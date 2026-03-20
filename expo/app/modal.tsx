import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState, useRef } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View, Animated as RNAnimated } from "react-native";
import { Play, Pause, X, CheckCircle2, Sparkles, BookOpen, Lightbulb, Zap, ChevronRight, Award } from "lucide-react-native";

import { useStudy } from "@/providers/study-provider";

type ExplainData = {
  title: string;
  simpleSummary: string;
  keyPoints: string[];
  analogy: string;
  example: string;
  funFact: string;
  nextSteps: string[];
  quiz: {
    question: string;
    options: string[];
    answer: string;
  };
};

export default function ModalScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const taskId = params.taskId as string;
  const passedTitle = params.title as string;
  const lessonMode = !!passedTitle && !taskId;

  const { todos, toggleTodo, completeFocusSession, xp, streak, level } = useStudy();

  // Pomodoro state
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [isActive, setIsActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [focusLength] = useState(25);
  const [breakLength] = useState(5);

  // Explain Simply state
  const [explainData, setExplainData] = useState<ExplainData | null>(null);
  const [loadingExplain, setLoadingExplain] = useState(false);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [quizRevealed, setQuizRevealed] = useState(false);

  // Animations
  const fadeAnim = useRef(new RNAnimated.Value(0)).current;
  const slideAnim = useRef(new RNAnimated.Value(50)).current;

  const task = todos.find((t) => t.id === taskId);
  const taskTitle = task ? task.title : (passedTitle || "Unlinked Focus Session");

  useEffect(() => {
    RNAnimated.parallel([
      RNAnimated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
      RNAnimated.spring(slideAnim, { toValue: 0, tension: 80, friction: 12, useNativeDriver: true }),
    ]).start();
  }, []);

  // If lesson mode, auto-fetch explanation
  useEffect(() => {
    if (lessonMode && passedTitle) {
      fetchExplanation(passedTitle);
    }
  }, [lessonMode, passedTitle]);

  const fetchExplanation = async (topic: string) => {
    setLoadingExplain(true);
    try {
      const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://10.0.2.2:5000";
      const res = await fetch(`${API_URL}/explain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, difficulty: "medium" }),
      });
      const data = await res.json();
      setExplainData(data);
    } catch (e) {
      setExplainData({
        title: topic,
        simpleSummary: "Could not connect to the AI backend. Make sure the server is running.",
        keyPoints: ["Check your EXPO_PUBLIC_API_URL", "Ensure the server is running on port 5000"],
        analogy: "",
        example: "",
        funFact: "",
        nextSteps: [],
        quiz: { question: "", options: [], answer: "" },
      });
    }
    setLoadingExplain(false);
  };

  // Pomodoro timer
  useEffect(() => {
    if (!lessonMode) {
      let interval: ReturnType<typeof setInterval> | null = null;
      if (isActive && timeLeft > 0) {
        interval = setInterval(() => setTimeLeft((prev) => prev - 1), 1000);
      } else if (isActive && timeLeft === 0) {
        if (mode === "focus") {
          completeFocusSession(focusLength);
          setMode("break");
          setTimeLeft(breakLength * 60);

          // Adaptive: Auto-complete current task and move to next
          if (taskId) {
            toggleTodo(taskId);
            const currentIndex = todos.findIndex((t) => t.id === taskId);
            const nextTask = todos[currentIndex + 1];
            if (nextTask) {
              router.setParams({ taskId: nextTask.id, title: nextTask.title });
              setTimeLeft(focusLength * 60);
              setIsActive(true);
            }
          }
        } else {
          setMode("focus");
          setTimeLeft(focusLength * 60);
        }
        setIsActive(false);
      }
      return () => { if (interval) clearInterval(interval); };
    }
  }, [isActive, timeLeft, mode, breakLength, focusLength, completeFocusSession, lessonMode]);

  const toggleTimer = () => setIsActive(!isActive);

  const completeTaskAndExit = () => {
    if (task && !task.completed) toggleTodo(task.id);
    completeFocusSession();
    router.back();
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // ─── LESSON / EXPLAIN SIMPLY MODE ───
  if (lessonMode) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" hidden={false} />
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.closeBtn}>
            <X color="#AFC2DB" size={24} />
          </Pressable>
          <View style={styles.xpBadge}>
            <Zap color="#FFD700" size={14} />
            <Text style={styles.xpBadgeText}>{xp} XP</Text>
          </View>
          <View style={styles.streakBadge}>
            <Text style={styles.streakEmoji}>🔥</Text>
            <Text style={styles.streakBadgeText}>{streak}</Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.explainScroll} showsVerticalScrollIndicator={false}>
          <RNAnimated.View style={[styles.explainHero, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
            <View style={styles.explainIconCircle}>
              <Lightbulb color="#FFD700" size={32} />
            </View>
            <Text style={styles.explainModeLabel}>EXPLAIN SIMPLY</Text>
            <Text style={styles.explainTitle}>{passedTitle}</Text>
          </RNAnimated.View>

          {loadingExplain ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color="#58CC02" />
              <Text style={styles.loadingText}>Duo is thinking...</Text>
            </View>
          ) : explainData ? (
            <RNAnimated.View style={{ opacity: fadeAnim }}>
              {/* Summary Card */}
              <View style={styles.explainCard}>
                <View style={styles.explainCardHeader}>
                  <BookOpen color="#58CC02" size={18} />
                  <Text style={styles.explainCardLabel}>Simple Summary</Text>
                </View>
                <Text style={styles.explainCardBody}>{explainData.simpleSummary}</Text>
              </View>

              {/* Key Points */}
              <View style={styles.explainCard}>
                <View style={styles.explainCardHeader}>
                  <Sparkles color="#1CB0F6" size={18} />
                  <Text style={styles.explainCardLabel}>Key Points</Text>
                </View>
                {explainData.keyPoints.map((point, i) => (
                  <View key={i} style={styles.keyPointRow}>
                    <View style={styles.keyPointDot} />
                    <Text style={styles.keyPointText}>{point}</Text>
                  </View>
                ))}
              </View>

              {/* Analogy */}
              {explainData.analogy ? (
                <View style={[styles.explainCard, styles.analogyCard]}>
                  <Text style={styles.analogyLabel}>💡 Think of it like...</Text>
                  <Text style={styles.analogyText}>{explainData.analogy}</Text>
                </View>
              ) : null}

              {/* Example */}
              {explainData.example ? (
                <View style={[styles.explainCard, styles.exampleCard]}>
                  <Text style={styles.exampleLabel}>📝 Example</Text>
                  <Text style={styles.exampleText}>{explainData.example}</Text>
                </View>
              ) : null}

              {/* Fun Fact */}
              {explainData.funFact ? (
                <View style={[styles.explainCard, styles.funFactCard]}>
                  <Text style={styles.funFactLabel}>🎉 Fun Fact</Text>
                  <Text style={styles.funFactText}>{explainData.funFact}</Text>
                </View>
              ) : null}

              {/* Quiz */}
              {explainData.quiz?.question ? (
                <View style={styles.quizCard}>
                  <View style={styles.quizHeader}>
                    <Award color="#FFD700" size={20} />
                    <Text style={styles.quizHeaderText}>Quick Quiz (+25 XP)</Text>
                  </View>
                  <Text style={styles.quizQuestion}>{explainData.quiz.question}</Text>
                  {explainData.quiz.options.map((opt, i) => {
                    const isCorrect = opt === explainData.quiz.answer;
                    const isSelected = selectedAnswer === opt;
                    let optStyle = styles.quizOption;
                    if (quizRevealed && isCorrect) optStyle = { ...styles.quizOption, ...styles.quizCorrect };
                    else if (quizRevealed && isSelected && !isCorrect) optStyle = { ...styles.quizOption, ...styles.quizWrong };

                    return (
                      <Pressable
                        key={i}
                        onPress={() => {
                          if (!quizRevealed) {
                            setSelectedAnswer(opt);
                            setQuizRevealed(true);
                          }
                        }}
                        style={[optStyle, isSelected && !quizRevealed ? styles.quizSelected : null]}
                      >
                        <Text style={styles.quizOptionText}>{opt}</Text>
                        {quizRevealed && isCorrect && <CheckCircle2 color="#58CC02" size={18} />}
                      </Pressable>
                    );
                  })}
                  {quizRevealed && (
                    <Text style={styles.quizResult}>
                      {selectedAnswer === explainData.quiz.answer ? "🎉 Correct! +25 XP" : `❌ The answer is: ${explainData.quiz.answer}`}
                    </Text>
                  )}
                </View>
              ) : null}

              {/* Next Steps */}
              {explainData.nextSteps?.length > 0 ? (
                <View style={styles.explainCard}>
                  <Text style={styles.explainCardLabel}>What to study next</Text>
                  {explainData.nextSteps.map((step, i) => (
                    <View key={i} style={styles.nextStepRow}>
                      <ChevronRight color="#58CC02" size={16} />
                      <Text style={styles.nextStepText}>{step}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </RNAnimated.View>
          ) : null}
        </ScrollView>

        <Pressable onPress={() => router.back()} style={styles.doneButton}>
          <CheckCircle2 color="#FFF" size={20} />
          <Text style={styles.doneButtonText}>Done Studying</Text>
        </Pressable>
      </View>
    );
  }

  // ─── POMODORO TIMER MODE ───
  return (
    <View style={styles.container}>
      <StatusBar style="light" hidden={false} />

      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.closeBtn}>
          <X color="#AFC2DB" size={24} />
        </Pressable>
        <Text style={styles.modeIndicator}>{mode === "focus" ? "FOCUS MODE" : "BREAK"}</Text>
        <View style={styles.xpBadge}>
          <Zap color="#FFD700" size={14} />
          <Text style={styles.xpBadgeText}>Lvl {level}</Text>
        </View>
      </View>

      <View style={styles.taskCard}>
        <Text style={styles.taskLabel}>Currently Working On</Text>
        <Text style={styles.taskTitle}>{taskTitle}</Text>
      </View>

      <View style={styles.timerWrapper}>
        <View style={styles.timerRing}>
          <View style={[styles.progressIndicator, { opacity: mode === "focus" ? 1 : 0.5 }]} />
          <Text style={styles.timeText}>{formatTime(timeLeft)}</Text>
          <Text style={styles.timeSubtext}>{mode === "focus" ? "Stay focused" : "Take a breather"}</Text>
        </View>
      </View>

      <View style={styles.controls}>
        <Pressable onPress={toggleTimer} style={styles.playBtn}>
          {isActive ? <Pause fill="#08101D" color="#08101D" size={32} /> : <Play fill="#08101D" color="#08101D" size={32} />}
        </Pressable>
      </View>

      <Pressable onPress={completeTaskAndExit} style={styles.completeSessionBtn}>
        <CheckCircle2 color="#6BE39A" size={20} />
        <Text style={styles.completeSessionText}>Complete Task & Finish</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#06140E", alignItems: "center", justifyContent: "space-between", paddingVertical: 60, paddingHorizontal: 20 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", width: "100%", gap: 10 },
  closeBtn: { padding: 10 },
  modeIndicator: { color: "#6BE39A", fontSize: 14, fontWeight: "800", letterSpacing: 2, flex: 1, textAlign: "center" },
  xpBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#1A2E24", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  xpBadgeText: { color: "#FFD700", fontSize: 12, fontWeight: "800" },
  streakBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "#2A1A0A", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  streakEmoji: { fontSize: 14 },
  streakBadgeText: { color: "#FF9500", fontSize: 12, fontWeight: "800" },
  taskCard: { width: "100%", alignItems: "center", marginTop: 20 },
  taskLabel: { color: "#8AA2BF", fontSize: 13, textTransform: "uppercase", fontWeight: "700", marginBottom: 8 },
  taskTitle: { color: "#F5F8FC", fontSize: 24, fontWeight: "800", textAlign: "center" },
  timerWrapper: { flex: 1, justifyContent: "center", alignItems: "center" },
  timerRing: { width: 300, height: 300, borderRadius: 150, borderWidth: 2, borderColor: "#1A2E24", alignItems: "center", justifyContent: "center" },
  progressIndicator: { position: "absolute", width: "100%", height: "100%", borderRadius: 150, borderWidth: 10, borderColor: "#6BE39A", borderTopColor: "transparent", borderRightColor: "transparent", transform: [{ rotate: "45deg" }] },
  timeText: { color: "#F5F8FC", fontSize: 72, fontWeight: "800", fontVariant: ["tabular-nums"] },
  timeSubtext: { color: "#6BE39A", fontSize: 16, fontWeight: "600", marginTop: 8 },
  controls: { marginBottom: 40 },
  playBtn: { width: 80, height: 80, borderRadius: 40, backgroundColor: "#6BE39A", justifyContent: "center", alignItems: "center", shadowColor: "#6BE39A", shadowOpacity: 0.4, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  completeSessionBtn: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#10261D", paddingHorizontal: 24, paddingVertical: 16, borderRadius: 20, borderWidth: 1, borderColor: "#214334" },
  completeSessionText: { color: "#D7F3E4", fontSize: 16, fontWeight: "700" },

  // Explain Simply styles
  explainScroll: { paddingHorizontal: 0, paddingBottom: 40, gap: 16, width: "100%" },
  explainHero: { alignItems: "center", gap: 12, marginBottom: 8, width: "100%" },
  explainIconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: "#1A2E24", alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#2A4E3A" },
  explainModeLabel: { color: "#58CC02", fontSize: 12, fontWeight: "900", letterSpacing: 2 },
  explainTitle: { color: "#F5F8FC", fontSize: 22, fontWeight: "800", textAlign: "center" },
  loadingBox: { alignItems: "center", gap: 12, paddingVertical: 40 },
  loadingText: { color: "#8AA2BF", fontSize: 14, fontWeight: "600" },

  explainCard: { backgroundColor: "#0D1E14", borderRadius: 20, padding: 18, gap: 10, borderWidth: 1, borderColor: "#1A3024", width: "100%" },
  explainCardHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  explainCardLabel: { color: "#58CC02", fontSize: 14, fontWeight: "800", textTransform: "uppercase", letterSpacing: 0.5 },
  explainCardBody: { color: "#D7E3F4", fontSize: 15, lineHeight: 24 },

  keyPointRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  keyPointDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#1CB0F6", marginTop: 6 },
  keyPointText: { color: "#D7E3F4", fontSize: 14, lineHeight: 22, flex: 1 },

  analogyCard: { backgroundColor: "#1A1A0A", borderColor: "#3A3A1A" },
  analogyLabel: { color: "#FFD700", fontWeight: "800", fontSize: 14 },
  analogyText: { color: "#E8E0C8", fontSize: 15, lineHeight: 24 },

  exampleCard: { backgroundColor: "#0A1A2E", borderColor: "#1A2A4E" },
  exampleLabel: { color: "#1CB0F6", fontWeight: "800", fontSize: 14 },
  exampleText: { color: "#C8DAF0", fontSize: 14, lineHeight: 22, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace" },

  funFactCard: { backgroundColor: "#1E0A2A", borderColor: "#3E1A5A" },
  funFactLabel: { color: "#D8A8FF", fontWeight: "800", fontSize: 14 },
  funFactText: { color: "#E0D0F0", fontSize: 14, lineHeight: 22 },

  quizCard: { backgroundColor: "#0D1E14", borderRadius: 20, padding: 18, gap: 12, borderWidth: 2, borderColor: "#58CC02", width: "100%" },
  quizHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  quizHeaderText: { color: "#FFD700", fontSize: 16, fontWeight: "900" },
  quizQuestion: { color: "#F5F8FC", fontSize: 16, fontWeight: "700", lineHeight: 24 },
  quizOption: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#162A1E", borderRadius: 14, padding: 14, borderWidth: 2, borderColor: "#1A3024" },
  quizSelected: { borderColor: "#58CC02" },
  quizCorrect: { borderColor: "#58CC02", backgroundColor: "#1A3A1E" },
  quizWrong: { borderColor: "#FF4444", backgroundColor: "#2A1414" },
  quizOptionText: { color: "#F5F8FC", fontSize: 15, fontWeight: "600" },
  quizResult: { color: "#58CC02", fontSize: 16, fontWeight: "800", textAlign: "center" },

  nextStepRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  nextStepText: { color: "#D7E3F4", fontSize: 14, flex: 1 },

  doneButton: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#58CC02", paddingHorizontal: 32, paddingVertical: 16, borderRadius: 20, shadowColor: "#58CC02", shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  doneButtonText: { color: "#FFF", fontSize: 16, fontWeight: "800" },
});
