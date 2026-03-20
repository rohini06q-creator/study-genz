import { generateObject, generateText } from "@rork-ai/toolkit-sdk";
import { z } from "zod";

export const todoSchema = z.object({
  shouldCreateTask: z.boolean(),
  title: z.string(),
  dueLabel: z.string(),
  category: z.string(),
  priority: z.enum(["low", "medium", "high"]),
  deadlineISO: z.string().optional(),
  confirmation: z.string(),
});

export const timetableClassSchema = z.object({
  day: z.string(),
  title: z.string(),
  time: z.string(),
  room: z.string(),
  accent: z.string(),
  duration: z.string(),
});

export const strategistPlanSchema = z.object({
  summary: z.string(),
  actions: z.array(z.string()),
  studyTips: z.array(z.string()),
  reasoning: z.array(z.string()),
  overloadWarning: z.string(),
  classes: z.array(timetableClassSchema),
});

export const analysisSchema = z.object({
  headline: z.string(),
  weakTopics: z.array(z.string()),
  actions: z.array(z.string()),
  consistency: z.string(),
  trend: z.string(),
});

export const generatedTaskSchema = z.object({
  tasks: z.array(
    z.object({
      title: z.string(),
      category: z.string(),
      dueLabel: z.string(),
      priority: z.enum(["low", "medium", "high"]),
    }),
  ),
});

export async function extractTodoFromPrompt(input: string) {
  console.log("[AI] extractTodoFromPrompt", input);
  return generateObject({
    messages: [
      {
        role: "user",
        content:
          "Turn this student message into one actionable study task if needed. Extract deadline when possible, infer a sensible priority, and return a friendly confirmation. Examples: 'Tomorrow I have an English test' becomes a high-priority study task due tomorrow. 'Interview on Friday at 10am, remind me to revise DSA' becomes a DSA task with the interview date. Message: " +
          input,
      },
    ],
    schema: todoSchema,
  });
}

export async function generatePersonalStudyPlan(input: string) {
  console.log("[AI] generatePersonalStudyPlan", input.slice(0, 120));
  return generateObject({
    messages: [
      {
        role: "user",
        content:
          "You are an AI personal study strategist for a computer science student. Analyze the syllabus, exam date, interview date, and available time. Generate a clear weekly Monday-Sunday study plan that spreads topics until the key dates, prioritizes interview-focused subjects like DSA and Aptitude when the interview is near, warns about overload, suggests compression when necessary, explains why the plan was generated, and returns practical day-wise study blocks with titles, time, room placeholder, accent color, and duration. Input: " +
          input,
      },
    ],
    schema: strategistPlanSchema,
  });
}

export async function generateStudyAnalysis(summary: string) {
  console.log("[AI] generateStudyAnalysis", summary.slice(0, 120));
  return generateObject({
    messages: [
      {
        role: "user",
        content:
          "Analyze this student productivity summary. Return a short headline, weak topics, a consistency insight, a trend insight, and precise next actions. Summary: " +
          summary,
      },
    ],
    schema: analysisSchema,
  });
}

export async function generateActionTasks(summary: string) {
  console.log("[AI] generateActionTasks", summary.slice(0, 120));
  return generateObject({
    messages: [
      {
        role: "user",
        content:
          "Generate 3 short study tasks based on this syllabus or weak area summary. Keep them actionable for a student and include subject and urgency. Summary: " +
          summary,
      },
    ],
    schema: generatedTaskSchema,
  });
}

export async function generateFocusModeCaption(prompt: string) {
  console.log("[AI] generateFocusModeCaption", prompt);
  return generateText(`Write a short polished study mode recommendation in one sentence for: ${prompt}`);
}
