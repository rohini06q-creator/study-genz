import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation } from "@tanstack/react-query";
import { Brain, CalendarClock, CalendarRange, CircleAlert, Sparkles, Upload } from "lucide-react-native";

import { generatePersonalStudyPlan, generateStudyAnalysis } from "@/lib/ai";
import { useStudy } from "@/providers/study-provider";
import type { TimetableClass } from "@/types/study";
import { CalendarPickerModal } from "@/components/date-picker";
import { TimetableGrid } from "@/components/timetable-grid";
import { LearningPath, type UnitItem, type LessonItem } from "@/components/learning-path";
import { useTheme } from "@/providers/theme-provider";
import { useRouter } from "expo-router";
import { Platform } from "react-native";
import { Sun, Moon } from "lucide-react-native";

export { ErrorBoundary } from "expo-router";

const DAY_OPTIONS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
const COLOR_OPTIONS = ["#6BE39A", "#7EC8FF", "#F4B466", "#D8A8FF", "#FF8B8B", "#89C2FF"];

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function PlannerScreen() {
  const {
    timetable,
    updateTimetable,
    todos,
    reminders,
    insights,
    nextActionText,
    plannerConfig,
    setPlannerConfig,
    rescheduleMissedTasks,
    addGeneratedTasks,
    learningPath,
    updateLearningPath,
  } = useStudy();

  const [syllabusText, setSyllabusText] = useState<string>(plannerConfig.syllabusText);
  const [fileName, setFileName] = useState<string>(plannerConfig.syllabusFileName || "Upload syllabus PDF or image");
  const [examDate, setExamDate] = useState<string>(plannerConfig.examDateISO ? plannerConfig.examDateISO.slice(0, 16) : "2026-03-28T09:00");
  const [interviewDate, setInterviewDate] = useState<string>(plannerConfig.interviewDateISO ? plannerConfig.interviewDateISO.slice(0, 16) : "2026-03-24T11:00");
  const [draftClasses, setDraftClasses] = useState<TimetableClass[]>(timetable);
  const [weeklySummary, setWeeklySummary] = useState<string>(plannerConfig.strategistSummary || "Generate a strategist plan to see your weekly schedule.");
  const [studyTips, setStudyTips] = useState<string[]>(plannerConfig.strategistActions ?? []);
  const [reasoning, setReasoning] = useState<string[]>(plannerConfig.strategistWhy ?? []);
  const [overloadWarning, setOverloadWarning] = useState<string>(plannerConfig.overloadWarning ?? "");
  const [analysisText, setAnalysisText] = useState<string>("Your preparation analysis will appear here.");
  const [showExamCalendar, setShowExamCalendar] = useState(false);
  const [showInterviewCalendar, setShowInterviewCalendar] = useState(false);
  const [uploadState, setUploadState] = useState<"idle" | "uploading" | "ocr" | "analyzing" | "success" | "error">("idle");
  const [uploadErrorMsg, setUploadErrorMsg] = useState("");
  
  // New AI Planner Preferences
  const [educationLevel, setEducationLevel] = useState<string>("University");
  const [studyHoursPerDay, setStudyHoursPerDay] = useState<string>("3");
  const [scheduleType, setScheduleType] = useState<"fixed" | "flexible">("fixed");
  const [breakPreference, setBreakPreference] = useState<string>("Pomodoro (25/5)");
  
  const router = useRouter();
  const { theme, toggleTheme, colors } = useTheme();

  useEffect(() => {
    setDraftClasses(timetable);
  }, [timetable]);

  const timetableMutation = useMutation({
    mutationFn: async () => {
      const payload = `Syllabus: ${syllabusText}\nExam Date: ${examDate}\nInterview Date: ${interviewDate}\nPending tasks: ${todos.filter((todo) => !todo.completed).map((todo) => `${todo.title} (${todo.category})`).join(", ")}`;
      return generatePersonalStudyPlan(payload);
    },
    onSuccess: (result) => {
      const normalized: TimetableClass[] = result.classes.map((entry, index) => ({
        id: createId(`class-${index}`),
        day: DAY_OPTIONS.includes(entry.day.toUpperCase() as typeof DAY_OPTIONS[number]) ? entry.day.toUpperCase() : "MON",
        title: entry.title,
        time: entry.time,
        room: entry.room || "Study desk",
        accent: entry.accent || COLOR_OPTIONS[index % COLOR_OPTIONS.length],
        duration: entry.duration,
        subject: entry.title,
        priority: index < 2 ? "high" : index < 5 ? "medium" : "low",
        reasoning: result.reasoning[index] ?? "Generated from syllabus pacing",
      }));
      setDraftClasses(normalized);
      setWeeklySummary(result.summary);
      setStudyTips(result.studyTips);
      setReasoning(result.reasoning);
      setOverloadWarning(result.overloadWarning);
      setPlannerConfig({
        syllabusText,
        syllabusFileName: fileName,
        examDateISO: new Date(examDate).toISOString(),
        interviewDateISO: new Date(interviewDate).toISOString(),
        strategistSummary: result.summary,
        strategistActions: result.actions,
        strategistWhy: result.reasoning,
        overloadWarning: result.overloadWarning,
        adaptiveMessage: "If tasks slip, the planner will push them into lighter remaining slots.",
      });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: (error) => {
      Alert.alert("Timetable generation failed", error.message);
    },
  });

  const analysisMutation = useMutation({
    mutationFn: async () => {
      const summary = `Summary: ${weeklySummary}. Overload: ${overloadWarning}. Reminders: ${reminders.map((reminder) => reminder.title).join(", ")}.`; 
      return generateStudyAnalysis(summary);
    },
    onSuccess: (result) => {
      setAnalysisText(`${result.headline}\n\nWeak topics: ${result.weakTopics.join(", ")}\n\nConsistency: ${result.consistency}\nTrend: ${result.trend}\n\nNext actions:\n• ${result.actions.join("\n• ")}`);
    },
    onError: (error) => {
      Alert.alert("Analyzer unavailable", error.message);
    },
  });

  const groupedByDay = useMemo<Record<string, TimetableClass[]>>(() => {
    return DAY_OPTIONS.reduce<Record<string, TimetableClass[]>>((accumulator, day) => {
      accumulator[day] = draftClasses.filter((item) => item.day === day);
      return accumulator;
    }, {});
  }, [draftClasses]);

  const handleDocumentPick = async () => {
    console.log("[Planner] pick source file");
    const result = await DocumentPicker.getDocumentAsync({
      multiple: false,
      type: ["application/pdf", "image/*", "text/*"],
      copyToCacheDirectory: true,
    });
    if (result.canceled) {
      return;
    }
    const asset = result.assets[0];
    setFileName(asset.name);
    setPlannerConfig({ syllabusFileName: asset.name });
    setSyllabusText((current) => `${current}\n\nAttached source: ${asset.name}`);
    setUploadState("uploading");
    setUploadErrorMsg("");
    
    try {
      const formData = new FormData();
      formData.append("file", {
        uri: Platform.OS === "android" ? asset.uri : asset.uri.replace("file://", ""),
        name: asset.name,
        type: asset.mimeType || "application/pdf"
      } as any);
      
      formData.append("educationLevel", educationLevel);
      formData.append("studyHoursPerDay", studyHoursPerDay);
      formData.append("scheduleType", scheduleType);
      formData.append("breakPreference", breakPreference);
      formData.append("examDate", examDate);

      const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:5000";
      
      // Simulate granular progress before the heavy request
      setTimeout(() => { if (uploadState === "uploading") setUploadState("ocr"); }, 800);
      setTimeout(() => { setUploadState("analyzing"); }, 2000);

      const res = await fetch(`${API_URL}/upload`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      
      if (data.units) {
        updateLearningPath(data.units);
      }
      if (data.weekly_plan) {
         const generatedClasses: TimetableClass[] = [];
         let idCount = 0;
         Object.keys(data.weekly_plan).forEach((day) => {
            const lessons = data.weekly_plan[day] || [];
            if (Array.isArray(lessons)) {
              lessons.forEach((lessonSlot: any) => {
                 let topicStr = "";
                 let timeStr = "";
                 let typeStr = "study";
                 
                 // Handle new object format vs old string format fallback
                 if (typeof lessonSlot === "string") {
                   topicStr = lessonSlot;
                   timeStr = "Unscheduled";
                 } else {
                   topicStr = lessonSlot.topic || "Study Session";
                   timeStr = lessonSlot.time || "Unscheduled";
                   typeStr = lessonSlot.type || "study";
                 }
                 
                 generatedClasses.push({
                   id: createId(`class-${idCount++}`),
                   day: day.substring(0, 3).toUpperCase(),
                   title: topicStr,
                   time: timeStr, 
                   room: typeStr === "break" ? "Rest Area" : "Study Desk",
                   accent: typeStr === "break" ? "#2A3B54" : (COLOR_OPTIONS[idCount % COLOR_OPTIONS.length] || COLOR_OPTIONS[0]),
                   duration: "Scheduled block",
                   subject: topicStr,
                   priority: typeStr === "break" ? "low" : "medium",
                   reasoning: typeStr === "break" ? "Scheduled Break" : "AI Scheduled Path",
                 });
              });
            }
         });
         setDraftClasses(generatedClasses);
      }
      setUploadState("success");
      Alert.alert("Success", "Syllabus analyzed successfully. Duolingo Path and Timetable updated!");
    } catch (e: any) {
      console.log(e);
      setUploadState("error");
      setUploadErrorMsg(e.message || "Network Error");
      Alert.alert("AI Backend Error", "Could not connect to the AI API. Verify EXPO_PUBLIC_API_URL in .env and ensure the backend is running.");
    }
  };

  const handleSavePlan = () => {
    updateTimetable(draftClasses);
    setPlannerConfig({
      syllabusText,
      syllabusFileName: fileName,
      examDateISO: new Date(examDate).toISOString(),
      interviewDateISO: new Date(interviewDate).toISOString(),
      strategistSummary: weeklySummary,
      strategistWhy: reasoning,
      overloadWarning,
    });
    Alert.alert("Timetable saved", "Your edited weekly timetable is now active.");
  };

  const handleActionTasks = () => {
    const generated = studyTips.slice(0, 3).map((item, index) => ({
      title: item,
      category: draftClasses[index]?.subject ?? "DSA",
      dueLabel: "Planned this week",
      priority: index === 0 ? "high" as const : "medium" as const,
      deadlineISO: index === 0 ? new Date(interviewDate).toISOString() : undefined,
    }));
    addGeneratedTasks(generated);
    Alert.alert("Tasks added", "Strategist actions were added to your work queue.");
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={[styles.content, { backgroundColor: colors.background }]} testID="planner-scroll">
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: -10 }}>
           <Text />
           <Pressable onPress={toggleTheme} style={styles.themeToggleBtn}>
             {theme === "dark" ? <Sun color={colors.text} size={24} /> : <Moon color={colors.text} size={24} />}
           </Pressable>
        </View>

        <View style={[styles.heroCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.heroTitle, { color: colors.text }]}>AI personal study strategist</Text>
          <Text style={styles.heroSubtitle}>Guide the planner with three inputs first: syllabus upload, exam date, and interview date/time.</Text>

          <View style={styles.flowStep}>
            <View style={styles.flowHeader}>
              <Upload color={colors.primary} size={16} />
              <Text style={[styles.flowTitle, { color: colors.text }]}>1. Upload syllabus</Text>
            </View>
            <Pressable onPress={handleDocumentPick} style={[styles.uploadButton, { backgroundColor: uploadState === 'error' ? colors.danger : colors.primary }]} testID="planner-upload-button">
              {["uploading", "ocr", "analyzing"].includes(uploadState) ? <ActivityIndicator color="#FFF" /> : <Upload color="#FFF" size={16} />}
              <Text style={styles.uploadButtonText}>
                {uploadState === "idle" && "Upload PDF to Gen AI"}
                {uploadState === "uploading" && "Uploading to server..."}
                {uploadState === "ocr" && "Extracting OCR text..."}
                {uploadState === "analyzing" && "AI drafting strategy..."}
                {uploadState === "success" && "Re-generate PDF AI Plan"}
                {uploadState === "error" && "Upload Failed. Retry"}
              </Text>
            </Pressable>
            {uploadState === "error" && <Text style={{ color: colors.danger, fontSize: 12 }}>{uploadErrorMsg}</Text>}
            <Text style={styles.fileName}>{fileName}</Text>
            <TextInput
              multiline
              value={syllabusText}
              onChangeText={setSyllabusText}
              style={styles.ocrInput}
              placeholder="Paste syllabus or extracted text here"
              placeholderTextColor="#6E85A4"
              testID="planner-ocr-input"
            />
          </View>

          <View style={styles.dateGrid}>
            <View style={styles.dateCard}>
              <View style={styles.flowHeader}>
                <CalendarRange color="#89C2FF" size={16} />
                <Text style={styles.flowTitle}>2. Target Exam Date</Text>
              </View>
              <Pressable onPress={() => setShowExamCalendar(true)} style={styles.dateInput} testID="planner-exam-date-input">
                <Text style={{ color: "#F5F8FC" }}>{examDate}</Text>
              </Pressable>
            </View>
            <View style={styles.dateCard}>
              <View style={styles.flowHeader}>
                <Sparkles color="#89C2FF" size={16} />
                <Text style={styles.flowTitle}>Daily Hours</Text>
              </View>
              <TextInput value={studyHoursPerDay} onChangeText={setStudyHoursPerDay} keyboardType="numeric" style={styles.dateInput} />
            </View>
          </View>

          <View style={styles.settingsGrid}>
            <View style={styles.settingPill}>
              <Text style={styles.settingLabel}>Level</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.settingScroll}>
                {["High School", "University", "Professional"].map((lvl) => (
                  <Pressable key={lvl} onPress={() => setEducationLevel(lvl)} style={[styles.chip, educationLevel === lvl && styles.chipActive]}>
                    <Text style={[styles.chipText, educationLevel === lvl && styles.chipTextActive]}>{lvl}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>

            <View style={styles.settingPill}>
              <Text style={styles.settingLabel}>Type</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Pressable onPress={() => setScheduleType("fixed")} style={[styles.chip, scheduleType === "fixed" && styles.chipActive]}>
                  <Text style={[styles.chipText, scheduleType === "fixed" && styles.chipTextActive]}>Fixed Slots</Text>
                </Pressable>
                <Pressable onPress={() => setScheduleType("flexible")} style={[styles.chip, scheduleType === "flexible" && styles.chipActive]}>
                  <Text style={[styles.chipText, scheduleType === "flexible" && styles.chipTextActive]}>Flexible Checklist</Text>
                </Pressable>
              </View>
            </View>
            
            <View style={styles.settingPill}>
              <Text style={styles.settingLabel}>Breaks</Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                {["Pomodoro (25/5)", "Long Blocks (50/10)"].map((bp) => (
                  <Pressable key={bp} onPress={() => setBreakPreference(bp)} style={[styles.chip, breakPreference === bp && styles.chipActive]}>
                    <Text style={[styles.chipText, breakPreference === bp && styles.chipTextActive]}>{bp}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.actionRow}>
            <Pressable onPress={() => timetableMutation.mutate()} style={[styles.secondaryButton, { flex: 1, borderColor: colors.border }]} testID="planner-generate-button">
              <Text style={[styles.secondaryButtonText, { color: colors.text }]}>Generate text plan (No PDF)</Text>
            </Pressable>
            <Pressable onPress={handleSavePlan} style={[styles.primaryButton, { backgroundColor: colors.primary }]} testID="planner-save-button">
              <Text style={[styles.primaryButtonText, { color: "#FFF" }]}>Save edits</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Why this plan was generated</Text>
          <Text style={styles.summaryText}>{weeklySummary}</Text>
          {overloadWarning ? (
            <View style={styles.warningCard}>
              <CircleAlert color="#FF9B9B" size={16} />
              <Text style={styles.warningText}>{overloadWarning}</Text>
            </View>
          ) : null}
          <View style={styles.reasoningStack}>
            {reasoning.map((item) => (
              <View key={item} style={styles.reasonPill}>
                <Text style={styles.reasonText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        {learningPath.length > 0 && (
          <View style={[styles.sectionCard, { backgroundColor: theme === "light" ? "transparent" : colors.card, borderColor: theme === "light" ? "transparent" : colors.border }]}>
            <View style={styles.sectionHeader}>
              <Sparkles color="#8CC6FF" size={16} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>Your Learning Path</Text>
            </View>
            <LearningPath 
              units={learningPath} 
              onLessonPress={(lesson, isLocked) => {
                if (isLocked) {
                   Alert.alert("Locked", "Complete previous lessons to unlock this one.");
                } else {
                   router.push(`/modal?title=${encodeURIComponent(lesson.title)}`);
                }
              }} 
            />
          </View>
        )}

        <View style={[styles.sectionCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Generated weekly study plan</Text>
          <View style={styles.tipGrid}>
            {studyTips.map((tip) => (
              <View key={tip} style={styles.tipPill}>
                <Text style={styles.tipText}>{tip}</Text>
              </View>
            ))}
          </View>
          <TimetableGrid 
            classes={draftClasses} 
            onClassPress={(cls: TimetableClass) => {
              Alert.alert(
                cls.title,
                `${cls.time}\nRoom: ${cls.room}\n\nWhy: ${cls.reasoning}`,
                [{ text: "OK" }]
              );
            }} 
          />
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Brain color="#8CC6FF" size={16} />
            <Text style={styles.sectionTitle}>Edit generated timetable</Text>
          </View>
          <View style={styles.classList}>
            {draftClasses.map((item, index) => (
              <View key={item.id} style={styles.classEditorCard}>
                <View style={styles.classEditorRow}>
                  <TextInput value={item.day} onChangeText={(value) => setDraftClasses((current) => current.map((entry) => entry.id === item.id ? { ...entry, day: value.toUpperCase() } : entry))} style={styles.dayInput} testID={`planner-day-${index}`} />
                  <TextInput value={item.time} onChangeText={(value) => setDraftClasses((current) => current.map((entry) => entry.id === item.id ? { ...entry, time: value } : entry))} style={styles.timeInput} testID={`planner-time-${index}`} />
                </View>
                <TextInput value={item.title} onChangeText={(value) => setDraftClasses((current) => current.map((entry) => entry.id === item.id ? { ...entry, title: value } : entry))} style={styles.mainInput} testID={`planner-title-${index}`} />
                <TextInput value={item.reasoning ?? ""} onChangeText={(value) => setDraftClasses((current) => current.map((entry) => entry.id === item.id ? { ...entry, reasoning: value } : entry))} style={styles.mainInput} placeholder="Why this session exists" placeholderTextColor="#6E85A4" testID={`planner-reason-${index}`} />
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Sparkles color="#8CC6FF" size={16} />
            <Text style={styles.sectionTitle}>Adaptive planning</Text>
          </View>
          <Text style={styles.summaryText}>{plannerConfig.adaptiveMessage ?? "If you miss a task, the planner will rebalance the remaining schedule."}</Text>
          <View style={styles.actionRow}>
            <Pressable onPress={rescheduleMissedTasks} style={styles.secondaryButton} testID="planner-reschedule-button">
              <Text style={styles.secondaryButtonText}>Auto-reschedule missed work</Text>
            </Pressable>
            <Pressable onPress={handleActionTasks} style={styles.primaryButton} testID="planner-create-tasks-button">
              <Text style={styles.primaryButtonText}>Create work tasks</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Sparkles color="#8CC6FF" size={16} />
            <Text style={styles.sectionTitle}>Strategist analysis</Text>
          </View>
          <Text style={styles.summaryText}>{nextActionText}</Text>
          <View style={styles.reasoningStack}>
            {insights.map((item) => (
              <View key={item.id} style={styles.insightCard}>
                <Text style={styles.insightTitle}>{item.title}</Text>
                <Text style={styles.insightText}>{item.description}</Text>
              </View>
            ))}
          </View>
          <Pressable onPress={() => analysisMutation.mutate()} style={styles.secondaryButton} testID="planner-analyze-button">
            <Text style={styles.secondaryButtonText}>Refresh analysis</Text>
          </Pressable>
          <Text style={styles.analysisText}>{analysisMutation.isPending ? "Analyzing your plan..." : analysisText}</Text>
        </View>
      </ScrollView>

      {showExamCalendar ? (
        <CalendarPickerModal
          visible={showExamCalendar}
          onClose={() => setShowExamCalendar(false)}
          onSelect={(iso: string) => {
            setExamDate(iso.slice(0, 16));
            setShowExamCalendar(false);
          }}
          initialDateISO={examDate + ":00Z"}
        />
      ) : null}

      {showInterviewCalendar ? (
        <CalendarPickerModal
          visible={showInterviewCalendar}
          onClose={() => setShowInterviewCalendar(false)}
          onSelect={(iso: string) => {
            setInterviewDate(iso.slice(0, 16));
            setShowInterviewCalendar(false);
          }}
          initialDateISO={interviewDate + ":00Z"}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#07111F" },
  content: { padding: 18, gap: 14, backgroundColor: "#07111F" },
  heroCard: { borderRadius: 26, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0D1828", padding: 16, gap: 14 },
  heroTitle: { color: "#F5F8FC", fontSize: 28, fontWeight: "800" as const },
  heroSubtitle: { color: "#7E94B2", lineHeight: 21 },
  flowStep: { gap: 10, borderRadius: 20, backgroundColor: "#101A2A", padding: 14 },
  flowHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  flowTitle: { color: "#F5F8FC", fontWeight: "700" as const },
  uploadButton: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14, backgroundColor: "#89C2FF", alignSelf: "flex-start" },
  uploadButtonText: { color: "#08101D", fontWeight: "700" as const },
  fileName: { color: "#9FD0FF", fontWeight: "600" as const },
  ocrInput: { minHeight: 150, borderRadius: 18, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0B1524", color: "#F5F8FC", padding: 14, textAlignVertical: "top" as const },
  dateGrid: { gap: 12 },
  dateCard: { borderRadius: 20, backgroundColor: "#101A2A", padding: 14, gap: 10 },
  dateInput: { borderRadius: 14, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0B1524", color: "#F5F8FC", paddingHorizontal: 12, paddingVertical: 12 },
  actionRow: { flexDirection: "row", gap: 12, flexWrap: "wrap" as const },
  primaryButton: { borderRadius: 14, backgroundColor: "#89C2FF", paddingHorizontal: 16, paddingVertical: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  primaryButtonText: { color: "#08101D", fontWeight: "700" as const },
  secondaryButton: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 14, borderWidth: 1, borderColor: "#22324D", paddingHorizontal: 16, paddingVertical: 14, backgroundColor: "#101A2A", alignSelf: "flex-start" },
  secondaryButtonText: { color: "#9FD0FF", fontWeight: "700" as const },
  settingsGrid: { gap: 14, marginTop: 4 },
  settingPill: { gap: 8 },
  settingLabel: { color: "#7E94B2", fontSize: 13, fontWeight: "600" as const, marginLeft: 4 },
  settingScroll: { gap: 10 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#101A2A", paddingHorizontal: 14, paddingVertical: 10 },
  chipActive: { backgroundColor: "#17304C", borderColor: "#29517D" },
  chipText: { color: "#7E94B2", fontWeight: "600" as const, fontSize: 12 },
  chipTextActive: { color: "#9FD0FF" },
  sectionCard: { borderRadius: 24, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0D1828", padding: 16, gap: 14 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  sectionTitle: { color: "#F5F8FC", fontSize: 18, fontWeight: "700" as const },
  summaryText: { color: "#D7E3F4", lineHeight: 22 },
  warningCard: { flexDirection: "row", alignItems: "flex-start", gap: 10, borderRadius: 16, backgroundColor: "#261416", borderWidth: 1, borderColor: "#5A3535", padding: 12 },
  warningText: { flex: 1, color: "#FFC1C1", lineHeight: 20 },
  reasoningStack: { gap: 10 },
  reasonPill: { borderRadius: 16, backgroundColor: "#101A2A", padding: 12 },
  reasonText: { color: "#D7E3F4", lineHeight: 20 },
  tipGrid: { flexDirection: "row", gap: 10, flexWrap: "wrap" as const },
  tipPill: { borderRadius: 999, backgroundColor: "#101A2A", paddingHorizontal: 12, paddingVertical: 10 },
  tipText: { color: "#D7E3F4", fontSize: 12, fontWeight: "600" as const },
  weekGrid: { gap: 10 },
  dayCard: { borderRadius: 18, backgroundColor: "#101A2A", padding: 12, gap: 8 },
  dayTitle: { color: "#F5F8FC", fontWeight: "700" as const },
  dayItem: { borderLeftWidth: 3, paddingLeft: 10, gap: 2 },
  dayItemTitle: { color: "#DCE7F8", fontWeight: "600" as const },
  dayItemMeta: { color: "#8195B0", fontSize: 12 },
  dayItemReason: { color: "#6BE39A", fontSize: 12 },
  emptyDay: { color: "#6E85A4" },
  classList: { gap: 10 },
  classEditorCard: { borderRadius: 18, backgroundColor: "#101A2A", padding: 12, gap: 10 },
  classEditorRow: { flexDirection: "row", gap: 10 },
  dayInput: { width: 72, borderRadius: 12, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0B1524", color: "#F5F8FC", paddingHorizontal: 12, paddingVertical: 12 },
  mainInput: { borderRadius: 12, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0B1524", color: "#F5F8FC", paddingHorizontal: 12, paddingVertical: 12 },
  timeInput: { flex: 1, borderRadius: 12, borderWidth: 1, borderColor: "#22324D", backgroundColor: "#0B1524", color: "#F5F8FC", paddingHorizontal: 12, paddingVertical: 12 },
  insightCard: { borderRadius: 16, backgroundColor: "#101A2A", padding: 12, gap: 4 },
  insightTitle: { color: "#F5F8FC", fontWeight: "700" as const },
  insightText: { color: "#C2D1E5", lineHeight: 20 },
  analysisText: { color: "#D7E3F4", lineHeight: 22 },
  themeToggleBtn: { zIndex: 10, padding: 8, borderRadius: 20, backgroundColor: 'rgba(128,128,128,0.1)' },
});
