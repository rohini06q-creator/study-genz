import * as DocumentPicker from "expo-document-picker";
import * as Haptics from "expo-haptics";
import * as Linking from "expo-linking";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  Brain,
  CalendarDays,
  Check,
  CheckCircle2,
  CircleAlert,
  Flame,
  Pencil,
  Sparkles,
  Target,
  Trophy,
  Upload,
  Zap,
  Star,
} from "lucide-react-native";
import { useRouter } from "expo-router";

import { AnimatedProgressRing, BarChartCard, LineChartCard, PieChartCard } from "@/components/study-charts";
import { extractTodoFromPrompt, generateActionTasks } from "@/lib/ai";
import { useStudy } from "@/providers/study-provider";
import { useTheme } from "@/providers/theme-provider";
import { Sun, Moon } from "lucide-react-native";
import type { DailyPlanItem, PreparationDiagnosisItem, StudyInsight, TodoItem } from "@/types/study";

export { ErrorBoundary } from "expo-router";

function buildCalendarUrl(title: string, deadlineISO?: string) {
  const start = deadlineISO ? new Date(deadlineISO) : new Date(Date.now() + 60 * 60 * 1000);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const toGoogleDate = (date: Date) => date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${toGoogleDate(start)}/${toGoogleDate(end)}`,
    details: "Created from AI Study Planner",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function toneStyle(tone: string) {
  if (tone === "positive") {
    return { borderColor: "#244C3B", backgroundColor: "#10261D" };
  }
  if (tone === "warning") {
    return { borderColor: "#5A3535", backgroundColor: "#261416" };
  }
  if (tone === "recovery") {
    return { borderColor: "#FFD700", backgroundColor: "#1A1A00" };
  }
  return { borderColor: "#22324D", backgroundColor: "#101A2A" };
}

function priorityColor(priority: DailyPlanItem["priority"]) {
  if (priority === "high") {
    return "#FF8B8B";
  }
  if (priority === "medium") {
    return "#F4B466";
  }
  return "#6BE39A";
}

export default function DashboardScreen() {
  const router = useRouter();
  const {
    profile,
    signIn,
    updateProfileName,
    addTodo,
    addGeneratedTasks,
    addReminder,
    todos,
    toggleTodo,
    subjectPerformance,
    progressData,
    studyTimeData,
    syllabusProgress,
    readinessScore,
    insights,
    nextActionText,
    preparationDiagnosis,
    dailyPlan,
    streak,
    xp,
    level,
    badges,
    streakRiskText,
    plannerConfig,
    learningPath,
    behavioralInsights,
  } = useStudy();

  const { theme, colors, toggleTheme } = useTheme();
  const styles = getStyles(colors, theme);

  const fade = useRef(new Animated.Value(0)).current;
  const [authMode, setAuthMode] = useState<"login" | "signup">("signup");
  const [name, setName] = useState<string>("Student");
  
  // Confetti Animation State
  const [showConfetti, setShowConfetti] = useState(false);
  const confettiAnims = useRef([...Array(15)].map(() => new Animated.Value(0))).current;

  const triggerConfetti = () => {
    setShowConfetti(true);
    confettiAnims.forEach((anim) => anim.setValue(0));
    const animations = confettiAnims.map((anim, i) => 
      Animated.sequence([
        Animated.delay(i * 30),
        Animated.timing(anim, { toValue: 1, duration: 1200, useNativeDriver: true })
      ])
    );
    Animated.parallel(animations).start(() => setShowConfetti(false));
  };

  const handleToggleMission = (originalId: string) => {
    const todo = todos.find(t => t.id === originalId);
    if (todo && !todo.completed) {
      triggerConfetti();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    toggleTodo(originalId);
  };
  const [email, setEmail] = useState<string>("student@example.com");
  const [password, setPassword] = useState<string>("password123");
  const [aiMessage, setAiMessage] = useState<string>("Tomorrow I have a DSA interview round");
  const [assistantReply, setAssistantReply] = useState<string>("Natural language turns into priority tasks, reminders, and next actions here.");
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [draftName, setDraftName] = useState<string>(profile?.name ?? "Student");
  const [pickedFileName, setPickedFileName] = useState<string>(plannerConfig.syllabusFileName || "No syllabus uploaded yet");

  const authMutation = useMutation({
    mutationFn: async () => {
      console.log("[Dashboard] auth submit", authMode, email);
      if (!email.trim() || !password.trim()) {
        throw new Error("Enter email and password");
      }
      return {
        id: email.toLowerCase(),
        email: email.toLowerCase(),
        name: name.trim() || "Student",
      };
    },
    onSuccess: (nextProfile) => {
      signIn(nextProfile);
      setDraftName(nextProfile.name);
    },
    onError: (error) => {
      Alert.alert("Authentication failed", error.message);
    },
  });

  const aiTodoMutation = useMutation({
    mutationFn: async (message: string) => extractTodoFromPrompt(message),
    onSuccess: async (result) => {
      if (!result.shouldCreateTask) {
        setAssistantReply("I understood the message, but it did not contain a clear study action.");
        return;
      }

      addTodo({
        title: result.title,
        category: result.category || "DSA",
        dueLabel: result.dueLabel || "Planned",
        completed: false,
        source: "ai",
        priority: result.priority,
        deadlineISO: result.deadlineISO,
      });

      if (result.deadlineISO) {
        addReminder({
          title: result.title,
          subject: result.category || "DSA",
          dueDate: result.dueLabel || new Date(result.deadlineISO).toLocaleString(),
          priority: result.priority,
          dueISO: result.deadlineISO,
        });
        await Linking.openURL(buildCalendarUrl(result.title, result.deadlineISO));
      }

      setAssistantReply(result.confirmation);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    },
    onError: (error) => {
      Alert.alert("AI assistant unavailable", error.message);
    },
  });

  const actionsMutation = useMutation({
    mutationFn: async () => {
      const weakest = [...subjectPerformance].sort((a, b) => a.value - b.value)[0]?.subject ?? "DSA";
      return generateActionTasks(`Readiness score: ${readinessScore}. Weak subject: ${weakest}. Strategist next action: ${nextActionText}.`);
    },
    onSuccess: (result) => {
      addGeneratedTasks(
        result.tasks.map((task) => ({
          ...task,
          deadlineISO: undefined,
        })),
      );
      setAssistantReply(`Added ${result.tasks.length} smart tasks to your work queue.`);
    },
    onError: (error) => {
      Alert.alert("Action engine unavailable", error.message);
    },
  });

  const handlePickPdf = useCallback(async () => {
    console.log("[Dashboard] pick syllabus start");
    const result = await DocumentPicker.getDocumentAsync({
      multiple: false,
      type: ["application/pdf", "image/*"],
      copyToCacheDirectory: true,
    });
    if (result.canceled) {
      return;
    }
    const asset = result.assets[0];
    setPickedFileName(asset.name);
    setAssistantReply("Syllabus file attached. Open Planner to generate a date-aware study timetable.");
  }, []);

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();
  }, [fade]);

  useEffect(() => {
    setDraftName(profile?.name ?? "Student");
  }, [profile?.name]);

  const handleSaveName = useCallback(() => {
    const nextName = draftName.trim() || "Student";
    updateProfileName(nextName);
    setIsEditingName(false);
  }, [draftName, updateProfileName]);

  const topDiagnosis = useMemo<PreparationDiagnosisItem[]>(() => preparationDiagnosis.slice(0, 3), [preparationDiagnosis]);
  const topBadges = useMemo(() => badges.slice(0, 3), [badges]);

  if (!profile) {
    return (
      <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
        <View style={styles.authShell}>
          <View style={styles.heroBadge}>
            <Sparkles color="#8FC6FF" size={16} />
            <Text style={styles.heroBadgeText}>AI Study Planner</Text>
          </View>
          <Text style={styles.authTitle}>A personal AI study strategist for engineering students.</Text>
          <Text style={styles.authSubtitle}>Track readiness, generate date-based schedules, and turn natural language into work instantly.</Text>
          <View style={styles.panel}>
            <View style={styles.authTabs}>
              <Pressable onPress={() => setAuthMode("login")} style={[styles.authTab, authMode === "login" ? styles.authTabActive : null]} testID="auth-login-tab">
                <Text style={styles.authTabText}>Login</Text>
              </Pressable>
              <Pressable onPress={() => setAuthMode("signup")} style={[styles.authTab, authMode === "signup" ? styles.authTabActive : null]} testID="auth-signup-tab">
                <Text style={styles.authTabText}>Sign up</Text>
              </Pressable>
            </View>
            {authMode === "signup" ? <TextInput value={name} onChangeText={setName} placeholder="Name" placeholderTextColor="#7086A7" style={styles.input} testID="auth-name-input" /> : null}
            <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor="#7086A7" autoCapitalize="none" style={styles.input} testID="auth-email-input" />
            <TextInput value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor="#7086A7" secureTextEntry style={styles.input} testID="auth-password-input" />
            <Pressable onPress={() => authMutation.mutate()} style={styles.primaryButton} testID="auth-submit-button">
              {authMutation.isPending ? <ActivityIndicator color="#08101D" /> : <Text style={styles.primaryButtonText}>{authMode === "login" ? "Enter dashboard" : "Create account"}</Text>}
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeArea}>
      <Animated.ScrollView style={{ opacity: fade }} contentContainerStyle={styles.content} testID="dashboard-scroll">
        <View style={styles.topRow}>
          <View style={styles.headerCopy}>
            {isEditingName ? (
              <View style={styles.nameEditRow}>
                <TextInput value={draftName} onChangeText={setDraftName} style={styles.nameInput} onSubmitEditing={handleSaveName} testID="profile-name-input" />
                <Pressable onPress={handleSaveName} style={styles.inlineSaveButton} testID="profile-name-save-button">
                  <Check color="#08101D" size={15} />
                </Pressable>
              </View>
            ) : (
              <View style={styles.nameRow}>
                <Text style={styles.greeting}>Hello {profile.name} ✏️</Text>
                <Pressable onPress={() => setIsEditingName(true)} style={styles.smallIconButton} testID="profile-name-edit-button">
                  <Pencil color="#D9E6F8" size={16} />
                </Pressable>
              </View>
            )}
            <Text style={styles.headerSubtext}>Command center for syllabus coverage, preparation diagnosis, and next best actions.</Text>
          </View>
          <View style={styles.quickLinks}>
            <Pressable onPress={toggleTheme} style={styles.linkPill} testID="theme-toggle-btn">
              {theme === "dark" ? <Sun color={colors.text} size={15} /> : <Moon color={colors.text} size={15} />}
            </Pressable>
            <Pressable onPress={() => void Linking.openURL("https://chat.openai.com")} style={styles.linkPill} testID="chatgpt-link-button">
              <Brain color="#9FD0FF" size={15} />
              <Text style={styles.linkPillText}>ChatGPT</Text>
            </Pressable>
            <Pressable onPress={() => void Linking.openURL("https://spotify.com")} style={styles.linkPill} testID="spotify-link-button">
              <Text style={styles.linkEmoji}>♫</Text>
              <Text style={styles.linkPillText}>Spotify</Text>
            </Pressable>
          </View>
        </View>

        {/* ─── RECOVERY MODE BANNER ─── */}
        {behavioralInsights.recoveryModeActive && (
          <View style={styles.recoveryBanner}>
            <View style={styles.recoveryContent}>
              <Sparkles color="#FFD700" size={20} />
              <View style={{ flex: 1 }}>
                <Text style={styles.recoveryTitle}>Recovery Mode Active</Text>
                <Text style={styles.recoveryText}>Don't worry about the streak! We've adjusted your plan to be lighter today. Small steps lead to big wins.</Text>
              </View>
            </View>
          </View>
        )}

        <View style={styles.analyticsHero}>
          <View style={styles.ringColumn}>
            <AnimatedProgressRing 
              covered={syllabusProgress.covered} 
              remaining={syllabusProgress.remaining} 
              label="Syllabus covered" 
              totalItems={syllabusProgress.totalItems}
              completedItems={syllabusProgress.completedItems}
              estimatedDays={syllabusProgress.estimatedDays}
              dailyPace={syllabusProgress.dailyPace}
              status={syllabusProgress.status}
            />
          </View>
          <View style={styles.analyticsColumn}>
            <View style={[styles.metricCard, styles.metricCardLarge]}>
              <Text style={styles.metricEyebrow}>Readiness score</Text>
              <Text style={styles.metricValue}>{readinessScore}</Text>
              <Text style={styles.metricHint}>Built from syllabus completion, consistency, and completed tasks.</Text>
            </View>
            <View style={styles.metricGrid}>
              <View style={[styles.metricCard, styles.metricGlowGreen]}>
                <Flame color="#6BE39A" size={18} />
                <Text style={styles.metricSmallValue}>{streak} day streak</Text>
                <Text style={styles.metricHint}>{streakRiskText}</Text>
              </View>
              <View style={[styles.metricCard, styles.metricGlowBlue]}>
                <Trophy color="#8FC6FF" size={18} />
                <Text style={styles.metricSmallValue}>Lvl {level} · {xp} XP</Text>
                <Text style={styles.metricHint}>Gamified momentum across daily execution.</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ─── GAMIFICATION HUB ─── */}
        <View style={styles.gamificationHub}>
          {/* XP Progress Bar */}
          <View style={styles.xpBarCard}>
            <View style={styles.xpBarHeader}>
              <View style={styles.xpLevelBadge}>
                <Star fill="#FFD700" color="#FFD700" size={16} />
                <Text style={styles.xpLevelText}>Level {level}</Text>
              </View>
              <Text style={styles.xpTotalText}>{xp} XP</Text>
            </View>
            <View style={styles.xpBarTrack}>
              <View style={[styles.xpBarFill, { width: `${Math.min(100, ((xp % 120) / 120) * 100)}%` }]} />
            </View>
            <Text style={styles.xpBarHint}>{120 - (xp % 120)} XP to Level {level + 1}</Text>
          </View>

          {/* Streak + Badges Row */}
          <View style={styles.gamificationRow}>
            <View style={[styles.metricCard, styles.streakCard]}>
              <View style={styles.streakFlameRow}>
                <Text style={styles.streakFlameEmoji}>🔥</Text>
                <Text style={styles.streakBigNumber}>{streak}</Text>
              </View>
              <Text style={styles.streakLabel}>Day Streak</Text>
              <Text style={styles.metricHint}>{streakRiskText}</Text>
            </View>
            <View style={[styles.metricCard, styles.metricGlowBlue]}>
              <Trophy color="#8FC6FF" size={18} />
              <Text style={styles.metricSmallValue}>{badges.length} Badges</Text>
              <Text style={styles.metricHint}>Keep grinding to unlock more achievements!</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Preparation diagnosis</Text>
          <View style={styles.diagnosisGrid}>
            {topDiagnosis.map((item) => (
              <View key={item.id} style={[styles.diagnosisCard, toneStyle(item.tone)]}>
                <CircleAlert color={item.tone === "warning" ? "#FF9B9B" : item.tone === "positive" ? "#76E0A3" : "#9FD0FF"} size={16} />
                <Text style={styles.diagnosisTitle}>{item.title}</Text>
                <Text style={styles.diagnosisText}>{item.description}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Actionable insights</Text>
          <View style={styles.insightStack}>
            {insights.map((item) => (
              <View key={item.id} style={[styles.insightCard, toneStyle(item.tone)]}>
                <Text style={styles.insightTitle}>{item.title}</Text>
                <Text style={styles.insightText}>{item.description}</Text>
              </View>
            ))}
          </View>
          <View style={styles.nextActionBanner}>
            <Target color="#6BE39A" size={16} />
            <Text style={styles.nextActionText}>{nextActionText}</Text>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Premium study analysis</Text>
          <LineChartCard data={progressData} />
          <BarChartCard data={subjectPerformance} />
          <PieChartCard data={studyTimeData} />
        </View>

        {/* ─── AI STUDY COACH — BEHAVIORAL INSIGHTS ─── */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>AI Study Coach</Text>
          <View style={styles.coachCard}>
            <View style={styles.coachHeader}>
              <Brain color="#8FC6FF" size={24} />
              <Text style={styles.coachTitle}>Personalized Strategy</Text>
            </View>
            <View style={styles.insightStatsRow}>
              <View style={styles.insightStat}>
                <Text style={styles.statValue}>{behavioralInsights.peakFocusHour}</Text>
                <Text style={styles.statLabel}>Peak Focus Hour</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.insightStat}>
                <Text style={styles.statValue}>{behavioralInsights.weakestSubject}</Text>
                <Text style={styles.statLabel}>Target Subject</Text>
              </View>
            </View>
            <View style={styles.coachContextCard}>
              <Text style={styles.coachAdvice}>
                {behavioralInsights.recoveryModeActive 
                  ? "You're currently in Recovery Mode. We've lightened your schedule to help you get back on track without feeling overwhelmed."
                  : behavioralInsights.consistencyTrend === "Upward"
                  ? "You're showing great momentum! Your focus duration is increasing. Consider tackling a harder unit tonight."
                  : "Your study pattern is stable. Research shows your peak learning happens in the morning sessions."}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleRow}>
              <Zap color="#FFD700" size={18} />
              <Text style={styles.sectionTitle}>Daily Missions</Text>
            </View>
            <Pressable onPress={() => actionsMutation.mutate()} style={styles.secondaryButton} testID="dashboard-generate-actions-button">
              <Sparkles color="#9FD0FF" size={14} />
              <Text style={styles.secondaryButtonText}>Generate tasks</Text>
            </Pressable>
          </View>
          <View style={styles.planList}>
            {dailyPlan.map((item, idx) => {
              const originalId = item.id.replace("daily-", "");
              const isCompleted = todos.find((t: TodoItem) => t.id === originalId)?.completed ?? false;
              return (
                <View key={item.id} style={[styles.missionCard, isCompleted && styles.missionCardDone]}>
                  <View style={styles.missionLeft}>
                    <Pressable onPress={() => handleToggleMission(originalId)} style={styles.missionCheckArea}>
                      <CheckCircle2 color={isCompleted ? "#58CC02" : "#5D7390"} size={22} />
                    </Pressable>
                    <View style={styles.planCopy}>
                      <Text style={[styles.planTitle, isCompleted && styles.missionDoneText]}>{item.title}</Text>
                      <Text style={styles.planMeta}>{item.block} · {item.subject}</Text>
                    </View>
                  </View>
                  <View style={styles.missionRight}>
                    <View style={styles.missionXPBadge}>
                      <Zap color="#FFD700" size={12} />
                      <Text style={styles.missionXPText}>+{item.durationMinutes || 50} XP</Text>
                    </View>
                    <Pressable onPress={() => router.push(`/modal?taskId=${originalId}`)} style={styles.startStudyBtn}>
                      <Text style={styles.startStudyBtnText}>{isCompleted ? "REVIEW" : "START"}</Text>
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Smart task detection</Text>
          <TextInput
            value={aiMessage}
            onChangeText={setAiMessage}
            placeholder="Tomorrow I have an OS test"
            placeholderTextColor="#6E85A4"
            style={styles.textArea}
            multiline
            testID="dashboard-ai-input"
          />
          <View style={styles.rowButtons}>
            <Pressable onPress={() => aiTodoMutation.mutate(aiMessage)} style={styles.primaryButton} testID="dashboard-ai-submit-button">
              {aiTodoMutation.isPending ? <ActivityIndicator color="#08101D" /> : <Text style={styles.primaryButtonText}>Detect task</Text>}
            </Pressable>
            <Pressable onPress={handlePickPdf} style={styles.secondaryButton} testID="dashboard-upload-syllabus-button">
              <Upload color="#9FD0FF" size={14} />
              <Text style={styles.secondaryButtonText}>Upload syllabus</Text>
            </Pressable>
          </View>
          <Text style={styles.mutedText}>{pickedFileName}</Text>
          <View style={styles.replyCard}>
            <Text style={styles.replyText}>{assistantReply}</Text>
          </View>
        </View>

        <View style={styles.sectionBlock}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          <View style={styles.badgeRow}>
            {topBadges.map((badge) => (
              <View key={badge.id} style={styles.badgeCard}>
                <Trophy color="#F4C66B" size={16} />
                <Text style={styles.badgeTitle}>{badge.title}</Text>
                <Text style={styles.badgeText}>{badge.description}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.footerInfo}>
          <CalendarDays color="#7E94B2" size={14} />
          <Text style={styles.footerInfoText}>Exam: {plannerConfig.examDateISO ? new Date(plannerConfig.examDateISO).toLocaleString() : "Not set"} · Interview: {plannerConfig.interviewDateISO ? new Date(plannerConfig.interviewDateISO).toLocaleString() : "Not set"}</Text>
        </View>
        {/* Confetti Overlay */}
        {showConfetti && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            {confettiAnims.map((anim, i) => (
              <Animated.View
                key={i}
                style={[
                  styles.confetti,
                  {
                    left: `${(i / 15) * 100}%`,
                    backgroundColor: ["#FFD700", "#FF4B4B", "#1CB0F6", "#58CC02"][i % 4],
                    transform: [
                      { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 800] }) },
                      { rotate: anim.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "720deg"] }) }
                    ],
                    opacity: anim.interpolate({ inputRange: [0.8, 1], outputRange: [1, 0] })
                  }
                ]}
              />
            ))}
          </View>
        )}
      </Animated.ScrollView>
    </SafeAreaView>
  );
}

const getStyles = (colors: any, theme: string) => StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 16, backgroundColor: colors.background },
  authShell: { flex: 1, padding: 22, justifyContent: "center", gap: 18, backgroundColor: colors.background },
  heroBadge: { flexDirection: "row", alignItems: "center", gap: 8, alignSelf: "flex-start", borderRadius: 999, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 10 },
  heroBadgeText: { color: colors.text, fontWeight: "700" as const },
  authTitle: { color: colors.text, fontSize: 32, fontWeight: "800" as const, lineHeight: 38 },
  authSubtitle: { color: colors.textMuted, lineHeight: 22 },
  panel: { borderRadius: 28, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, padding: 16, gap: 12 },
  authTabs: { flexDirection: "row", gap: 10 },
  authTab: { flex: 1, borderRadius: 14, backgroundColor: colors.border, paddingVertical: 12, alignItems: "center" },
  authTabActive: { backgroundColor: colors.card },
  authTabText: { color: colors.text, fontWeight: "700" as const },
  input: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: theme === "light" ? "#FFF" : "#101A2A", color: colors.text, paddingHorizontal: 14, paddingVertical: 14 },
  textArea: { minHeight: 110, borderRadius: 18, borderWidth: 1, borderColor: colors.border, backgroundColor: theme === "light" ? "#FFF" : "#101A2A", color: colors.text, padding: 14, textAlignVertical: "top" as const },
  primaryButton: { borderRadius: 16, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  primaryButtonText: { color: "#FFF", fontWeight: "800" as const },
  secondaryButton: { borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, paddingHorizontal: 14, paddingVertical: 14, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8 },
  secondaryButtonText: { color: colors.text, fontWeight: "700" as const },
  topRow: { gap: 14 },
  headerCopy: { gap: 8 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  nameEditRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  greeting: { color: colors.text, fontSize: 30, fontWeight: "800" as const },
  headerSubtext: { color: colors.textMuted, lineHeight: 21 },
  nameInput: { flex: 1, borderRadius: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.cardAlt, color: colors.text, paddingHorizontal: 12, paddingVertical: 10, fontSize: 18, fontWeight: "700" as const },
  inlineSaveButton: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  smallIconButton: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.cardAlt, alignItems: "center", justifyContent: "center" },
  quickLinks: { flexDirection: "row", gap: 10, flexWrap: "wrap" as const },
  linkPill: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 999, backgroundColor: colors.cardAlt, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: colors.border },
  linkPillText: { color: colors.text, fontWeight: "700" as const },
  linkEmoji: { color: "#35C75A", fontWeight: "800" as const },
  analyticsHero: { gap: 14 },
  ringColumn: { borderRadius: 30, backgroundColor: theme === "light" ? "#F0F4F8" : "#091423" },
  analyticsColumn: { gap: 12 },
  metricGrid: { gap: 12 },
  metricCard: { borderRadius: 24, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, padding: 16, gap: 8 },
  metricCardLarge: { shadowColor: "#6BE39A", shadowOpacity: 0.2, shadowRadius: 24, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  metricGlowGreen: { shadowColor: "#6BE39A", shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  metricGlowBlue: { shadowColor: "#8FC6FF", shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  metricEyebrow: { color: colors.textMuted, fontSize: 12, fontWeight: "700" as const, textTransform: "uppercase" as const },
  metricValue: { color: colors.text, fontSize: 42, fontWeight: "800" as const },
  metricSmallValue: { color: colors.text, fontSize: 18, fontWeight: "800" as const },
  metricHint: { color: colors.textMuted, lineHeight: 20, fontSize: 13 },
  sectionBlock: { gap: 12 },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: "800" as const },
  diagnosisGrid: { gap: 10 },
  diagnosisCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 8 },
  diagnosisTitle: { color: colors.text, fontWeight: "700" as const },
  diagnosisText: { color: colors.textMuted, lineHeight: 20 },
  insightStack: { gap: 10 },
  insightCard: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 8 },
  insightTitle: { color: colors.text, fontWeight: "800" as const },
  insightText: { color: colors.textMuted, lineHeight: 20 },
  nextActionBanner: { flexDirection: "row", gap: 10, alignItems: "center", borderRadius: 18, backgroundColor: theme === "light" ? "#E8F5E9" : "#0E2118", borderWidth: 1, borderColor: theme === "light" ? "#C8E6C9" : "#214334", padding: 14 },
  nextActionText: { flex: 1, color: theme === "light" ? "#2E7D32" : "#D7F3E4", lineHeight: 20, fontWeight: "700" as const },
  sectionHeaderRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  planList: { gap: 10 },
  planCard: { flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, padding: 14 },
  priorityDot: { width: 12, height: 12, borderRadius: 999 },
  planCopy: { flex: 1, gap: 4 },
  planTitle: { color: colors.text, fontWeight: "700" as const },
  planMeta: { color: colors.textMuted, fontSize: 12 },
  startStudyBtn: { backgroundColor: colors.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  startStudyBtnText: { color: "#FFF", fontSize: 12, fontWeight: "800" as const },
  rowButtons: { flexDirection: "row", gap: 10, flexWrap: "wrap" as const },
  mutedText: { color: colors.textMuted, fontSize: 12 },
  replyCard: { borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, padding: 14 },
  replyText: { color: colors.text, lineHeight: 21 },
  badgeRow: { gap: 10 },
  badgeCard: { borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 8 },
  badgeTitle: { color: colors.text, fontWeight: "800" as const },
  badgeText: { color: colors.textMuted, lineHeight: 20 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },

  // Coach Styles
  coachCard: { borderRadius: 24, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, padding: 20, gap: 16 },
  coachHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  coachTitle: { color: colors.text, fontSize: 18, fontWeight: "800" as const },
  insightStatsRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", backgroundColor: colors.cardAlt, padding: 16, borderRadius: 20 },
  insightStat: { flex: 1, alignItems: "center", gap: 4 },
  statValue: { color: colors.text, fontSize: 15, fontWeight: "800" as const },
  statLabel: { color: colors.textMuted, fontSize: 11, fontWeight: "600" as const, textTransform: "uppercase" as const },
  statDivider: { width: 1, height: 30, backgroundColor: colors.border },
  coachContextCard: { backgroundColor: theme === "light" ? "#F0F7FF" : "#0E1A2B", padding: 14, borderRadius: 16, borderLeftWidth: 4, borderLeftColor: "#8FC6FF" },
  coachAdvice: { color: colors.text, fontSize: 14, lineHeight: 22, fontWeight: "600" as const },

  footerInfo: { flexDirection: "row", gap: 8, alignItems: "center", paddingBottom: 12 },
  footerInfoText: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 18 },

  // Gamification Hub
  gamificationHub: { gap: 12 },
  xpBarCard: { borderRadius: 20, borderWidth: 1, borderColor: theme === "light" ? "#E0C860" : "#3A351A", backgroundColor: theme === "light" ? "#FFFDE7" : "#1A1A0A", padding: 16, gap: 10 },
  xpBarHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  xpLevelBadge: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: theme === "light" ? "#FFF9C4" : "#2A2A0A", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  xpLevelText: { color: "#FFD700", fontWeight: "900", fontSize: 14 },
  xpTotalText: { color: theme === "light" ? "#5D5200" : "#FFD700", fontWeight: "800", fontSize: 18 },
  xpBarTrack: { height: 12, backgroundColor: theme === "light" ? "#FFF9C4" : "#2A2A0A", borderRadius: 6 },
  xpBarFill: { height: 12, backgroundColor: "#FFD700", borderRadius: 6 },
  xpBarHint: { color: theme === "light" ? "#8D7B00" : "#B8A830", fontSize: 12, fontWeight: "600" },
  gamificationRow: { flexDirection: "row", gap: 12 },
  streakCard: { shadowColor: "#FF6B00", shadowOpacity: 0.16, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 6, flex: 1 },
  streakFlameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  streakFlameEmoji: { fontSize: 28 },
  streakBigNumber: { color: "#FF6B00", fontSize: 36, fontWeight: "900" },
  streakLabel: { color: colors.text, fontSize: 14, fontWeight: "800" },

  // Missions
  missionCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, padding: 14 },
  missionCardDone: { opacity: 0.7, borderColor: theme === "light" ? "#C8E6C9" : "#214334" },
  missionLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  missionCheckArea: { padding: 4 },
  missionDoneText: { textDecorationLine: "line-through" as const, color: colors.textMuted },
  missionRight: { alignItems: "flex-end", gap: 6 },
  missionXPBadge: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: theme === "light" ? "#FFF9C4" : "#1A1A0A", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  missionXPText: { color: "#FFD700", fontSize: 11, fontWeight: "800" },

  recoveryBanner: { backgroundColor: "#1A1A00", borderRadius: 20, borderWidth: 1, borderColor: "#FFD700", padding: 16, marginBottom: 20 },
  recoveryContent: { flexDirection: "row", gap: 12, alignItems: "center" },
  recoveryTitle: { color: "#FFD700", fontSize: 16, fontWeight: "800" },
  recoveryText: { color: "#E0C860", fontSize: 13, lineHeight: 18, marginTop: 2 },

  confetti: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    zIndex: 9999,
  },
});
