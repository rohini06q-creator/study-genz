require("dotenv").config();
const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const cors = require("cors");
const { OpenAI } = require("openai");
const { CSPTimetableGenerator } = require("./scheduler");

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: "uploads/" });

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || "dummy", // The user needs to supply this
});

app.post("/upload", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded" });
    }

    const educationLevel = req.body.educationLevel || "University";
    const studyHoursPerDay = req.body.studyHoursPerDay || "2";
    const scheduleType = req.body.scheduleType || "fixed";
    const breakPreference = req.body.breakPreference || "Pomodoro short breaks";
    const examDate = req.body.examDate || "Not specified";

    const fs = require("fs");
    const dataBuffer = fs.readFileSync(req.file.path);
    const isImage = req.file.mimetype && req.file.mimetype.startsWith("image/");

    let syllabusText = "";
    let base64Image = null;

    if (isImage) {
      base64Image = dataBuffer.toString("base64");
    } else {
      const pdfData = await pdfParse(dataBuffer);
      syllabusText = pdfData.text;
    }

    const successMultiplier = req.body.successMultiplier || 1.0;
    const recoveryMode = req.body.recoveryMode || false;
    
    const difficultyScaling = successMultiplier > 1.3 ? "ADVANCED (higher focus blocks, 60-90min)" : 
                             successMultiplier < 0.7 ? "INTRODUCTORY (shorter blocks, 30-45min)" : "BALANCED";

    const promptText = `
USER PREFERENCES:
- Education Level: ${educationLevel}
- Daily Study Commitment: ${studyHoursPerDay} hours per day
- Target Exam Date: ${examDate}
- Schedule Style: ${scheduleType}
- Break Preference: ${breakPreference}

${isImage ? "Analyze the attached image which is the syllabus." : `Syllabus Content:\n${syllabusText.substring(0, 15000)}`}

INSTRUCTIONS:
1. "units": Extract subjects into a structured "Learning Path". Each Unit contains Lessons. 
   - Assign difficulty (easy, medium, hard, revision).
   - EXPLICITLY set "completed" to false for all lessons.
   - Assign an "xpReward" integer (e.g., 50, 100, 150) based on complexity.
   - Assign "durationMin" integer (e.g., 30, 45, 60, 90) estimating how long a student needs to study this topic. Ensure this reflects the ${difficultyScaling} scaling.

OUTPUT JSON FORMAT:
{
  "units": [
    {
      "unit": "Subject Name",
      "lessons": [
        { "title": "Topic", "difficulty": "medium", "completed": false, "xpReward": 50, "durationMin": 45 }
      ]
    }
  ]
}
`;

    const userMessageContent = isImage 
      ? [
          { type: "text", text: promptText },
          { type: "image_url", image_url: { url: `data:${req.file.mimetype};base64,${base64Image}` } }
        ]
      : promptText;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are an elite AI study strategist. 
Current Student Adaptive State: ${difficultyScaling}.
${recoveryMode ? "URGENT: Student is in RECOVERY MODE (streak broken). Keep the first 2 days very light and highlight them as 'Recovery Steps'." : ""}
Analyze the uploaded syllabus and user preferences to generate a highly detailed, gamified study planner.
Output JSON ONLY exactly matching the requested format.`,
        },
        {
          role: "user",
          content: userMessageContent,
        },
      ],
    });

    const result = JSON.parse(response.choices[0].message.content);
    
    // Pass extracted lessons to CSP Engine
    const allTopics = [];
    if (result.units) {
      result.units.forEach(u => {
        if (u.lessons) {
          u.lessons.forEach(l => {
            l.durationMin = l.durationMin || 45;
            l.xpReward = l.xpReward || 50;
            allTopics.push(l);
          });
        }
      });
    }

    const scheduler = new CSPTimetableGenerator(
      parseInt(studyHoursPerDay) || 2, 
      breakPreference
    );
    const generatedWeeklyPlan = scheduler.generate(allTopics);

    result.weekly_plan = generatedWeeklyPlan;

    // Cleanup the uploaded file
    fs.unlinkSync(req.file.path);
    
    res.json(result);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Error processing PDF" });
  }
});

// "Explain Simply" endpoint for Duolingo-style topic breakdowns
app.post("/explain", express.json(), async (req, res) => {
  try {
    const { topic, difficulty } = req.body;
    if (!topic) return res.status(400).json({ error: "No topic provided" });

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: "You are Duo, the world's best teacher. Explain topics like Duolingo teaches languages — using simple analogies, bite-sized chunks, examples, and a fun voice. Output JSON only.",
        },
        {
          role: "user",
          content: `Explain this topic at a "${difficulty || 'medium'}" difficulty level in a way a student would love:

Topic: "${topic}"

OUTPUT JSON FORMAT:
{
  "title": "Topic Name",
  "simpleSummary": "A 2-3 sentence ELI5 summary",
  "keyPoints": ["point 1", "point 2", "point 3"],
  "analogy": "A real-world analogy that makes this click",
  "example": "A concrete, short code or math example if applicable",
  "funFact": "An interesting fact related to this",
  "nextSteps": ["what to study next 1", "what to study next 2"],
  "quiz": {
    "question": "A quick check question",
    "options": ["A", "B", "C", "D"],
    "answer": "B"
  }
}`,
        },
      ],
    });
    const result = JSON.parse(response.choices[0].message.content);
    res.json(result);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "AI explanation failed" });
  }
});

// Smart resource suggestions
app.post("/suggest-resources", express.json(), async (req, res) => {
  try {
    const { topic, subject } = req.body;
    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "Suggest the best free learning resources for a student. Output JSON only." },
        {
          role: "user",
          content: `Suggest 3-5 high quality free resources for studying "${topic}" in "${subject || 'Computer Science'}".
OUTPUT: { "resources": [{ "title": "Resource Name", "url": "https://...", "type": "video|article|practice", "why": "One line reason" }] }`,
        },
      ],
    });
    const result = JSON.parse(response.choices[0].message.content);
    res.json(result);
  } catch (err) {
    console.log(err);
    res.status(500).json({ error: "Suggestion failed" });
  }
});

app.listen(5000, () => console.log("Server running on port 5000"));
