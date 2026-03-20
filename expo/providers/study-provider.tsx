import AsyncStorage from "@react-native-async-storage/async-storage";
import createContextHook from "@nkzw/create-context-hook";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import {
  defaultPlaylists,
  defaultSnapshot,
  sampleBadges,
  sampleDailyPlan,
  sampleDiagnosis,
  sampleProgress,
  sampleStudyTime,
  sampleSubjectPerformance,
} from "@/mocks/study-data";
import type {
  BadgeItem,
  DailyPlanItem,
  NoteItem,
  PlannerConfig,
  PlannerSnapshot,
  PlaylistItem,
  PreparationDiagnosisItem,
  ProgressPoint,
  ReminderItem,
  ResourceFolder,
  ResourceItem,
  StudyGoal,
  StudyInsight,
  StudyMode,
  SubjectPerformance,
  TimeDistributionItem,
  TimetableClass,
  TodoItem,
  UserProfile,
  UnitItem,
  LessonItem,
} from "@/types/study";

const STORAGE_KEY = "ai-study-planner-v3";

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatDueLabel(deadlineISO?: string) {
  if (!deadlineISO) {
    return "Planned";
  }
  const date = new Date(deadlineISO);
  return `${date.toLocaleDateString()} · ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

function getModeMeta(mode: StudyMode) {
  switch (mode) {
    case "auto":
      return {
        vibeTitle: "Adaptive Study Flow",
        banner: "AI auto mode is reading workload, dates, and energy.",
        message: "The system is balancing urgency, focus, and recovery automatically.",
      };
    case "late-night-focus":
      return {
        vibeTitle: "Night Owl Focus",
        banner: "Darker tones and lighter cognitive load for late hours.",
        message: "Keep the session quiet, short, and low-friction tonight.",
      };
    case "high-energy-boost":
      return {
        vibeTitle: "Momentum Boost",
        banner: "Fast-paced study sprints with energetic playlists.",
        message: "Push through quick wins and timed practice while momentum is high.",
      };
    case "deep-focus":
      return {
        vibeTitle: "Intense Focus Mode",
        banner: "Heavy tasks ahead. Hide the noise and stay on one objective.",
        message: "This mode favors long blocks, high-priority work, and fewer distractions.",
      };
    case "calm-prep":
      return {
        vibeTitle: "Calm Study Flow",
        banner: "Steady prep mode for revision, reading, and retention.",
        message: "Stay relaxed and steady while consolidating core topics.",
      };
    case "interview-mode":
      return {
        vibeTitle: "Interview Lock-In",
        banner: "Mock interviews, DSA, aptitude, and HR prep take priority now.",
        message: "The system is tilting everything toward interview performance.",
      };
    default:
      return {
        vibeTitle: "Steady Study Groove",
        banner: "Balanced workload detected. Maintain steady pace.",
        message: "Mix focus blocks with recovery so you stay consistent through the week.",
      };
  }
}

function buildPlaylists(mode: StudyMode): PlaylistItem[] {
  const subtitles: Record<StudyMode, [string, string, string]> = {
    auto: ["AI-picked focus playlists", "Adaptive study soundscapes", "Flexible productivity mixes"],
    "late-night-focus": ["Soft night focus playlists", "Quiet low-light study music", "Midnight productivity mixes"],
    "high-energy-boost": ["Upbeat sprint playlists", "Fast revision energy", "High-tempo productivity mixes"],
    "deep-focus": ["Deep work playlists", "Long-form concentration", "Minimal distraction mixes"],
    "calm-prep": ["Calm prep playlists", "Gentle study music", "Soft productivity mixes"],
    "balanced-groove": ["Balanced focus playlists", "Steady study music", "Warm productivity mixes"],
    "interview-mode": ["Interview focus playlists", "Coding interview ambience", "Confidence-building mixes"],
  };

  const nextSubtitles = subtitles[mode];
  return [
    { ...defaultPlaylists[0], subtitle: nextSubtitles[0], url: "https://spotify.com" },
    { ...defaultPlaylists[1], subtitle: nextSubtitles[1], url: "https://youtube.com" },
    { ...defaultPlaylists[2], subtitle: nextSubtitles[2], url: "https://music.apple.com" },
  ];
}

function getDaysUntil(dateISO?: string) {
  if (!dateISO) {
    return Number.POSITIVE_INFINITY;
  }
  const now = Date.now();
  const target = new Date(dateISO).getTime();
  return Math.ceil((target - now) / (1000 * 60 * 60 * 24));
}

function computeAutoMode(snapshot: PlannerSnapshot): { mode: StudyMode; reason: string } {
  const nowHour = new Date().getHours();
  const interviewDays = getDaysUntil(snapshot.plannerConfig.interviewDateISO);
  const examDays = getDaysUntil(snapshot.plannerConfig.examDateISO);
  const overdueHigh = snapshot.todos.filter((item) => !item.completed && item.priority === "high").length;

  if (interviewDays <= 3) {
    return { mode: "interview-mode", reason: "Interview proximity detected. Prioritizing DSA, aptitude, mock rounds, and HR prep." };
  }
  if (nowHour >= 22 || nowHour < 5) {
    return { mode: "late-night-focus", reason: "Late hours detected. Shifting to a quieter, lighter mode." };
  }
  if (overdueHigh >= 3 || examDays <= 5) {
    return { mode: "deep-focus", reason: "Heavy workload ahead. Deep Focus will protect your most important work." };
  }
  if (snapshot.streak >= 5) {
    return { mode: "high-energy-boost", reason: "Consistency is strong. You can handle shorter, sharper bursts." };
  }
  return { mode: "calm-prep", reason: "A steady prep mode is the safest fit for your current workload." };
}

function generateTodayPlan(snapshot: PlannerSnapshot): DailyPlanItem[] {
  const pendingTodos = snapshot.todos.filter((item) => !item.completed).slice(0, 4);
  const blocks = ["5:00 PM - 6:00 PM", "6:15 PM - 7:00 PM", "7:20 PM - 8:10 PM", "8:30 PM - 9:00 PM"];
  if (pendingTodos.length === 0) {
    return sampleDailyPlan;
  }

  return pendingTodos.map((todo, index) => ({
    id: `daily-${todo.id}`,
    title: todo.title,
    block: blocks[index] ?? "Planned block",
    priority: todo.priority,
    subject: todo.category,
    durationMinutes: [60, 45, 50, 30][index] ?? 30,
  }));
}

function computeSyllabusCoverage(snapshot: PlannerSnapshot) {
  const totalItems = Math.max(snapshot.timetable.length + snapshot.todos.length, 1);
  const completedItems = snapshot.todos.filter((item) => item.completed).length + Math.round(snapshot.goals.reduce((sum, goal) => sum + goal.progress, 0) / Math.max(snapshot.goals.length, 1) / 25);
  const percent = Math.max(12, Math.min(96, Math.round((completedItems / totalItems) * 100)));
  
  const status = percent >= 50 ? "on-track" : percent >= 30 ? "delayed" : "behind";
  const estimatedDays = Math.max(1, Math.ceil((totalItems - completedItems) / 2));
  const dailyPace = Math.ceil((totalItems - completedItems) / estimatedDays);
  
  return { covered: percent, remaining: 100 - percent, totalItems, completedItems, estimatedDays, dailyPace, status };
}

function computeReadinessScore(snapshot: PlannerSnapshot, subjectPerformance: SubjectPerformance[]) {
  const syllabusCoverage = computeSyllabusCoverage(snapshot).covered;
  const consistency = Math.min(100, snapshot.streak * 14);
  const completedTasks = Math.round((snapshot.todos.filter((item) => item.completed).length / Math.max(snapshot.todos.length, 1)) * 100);
  const subjectAverage = Math.round(subjectPerformance.reduce((sum, item) => sum + item.value, 0) / Math.max(subjectPerformance.length, 1));
  return Math.round(syllabusCoverage * 0.35 + consistency * 0.2 + completedTasks * 0.25 + subjectAverage * 0.2);
}

function generateInsights(snapshot: PlannerSnapshot, subjectPerformance: SubjectPerformance[]): StudyInsight[] {
  const weakest = [...subjectPerformance].sort((a, b) => a.value - b.value)[0];
  const interviewDays = getDaysUntil(snapshot.plannerConfig.interviewDateISO);
  const examDays = getDaysUntil(snapshot.plannerConfig.examDateISO);
  const missedTasks = snapshot.todos.filter((item) => !item.completed && item.priority === "high").length;

  return [
    {
      id: "insight-1",
      title: interviewDays <= 3 ? "Interview pressure detected" : `Focus more on ${weakest?.subject ?? "DSA"}`,
      description: interviewDays <= 3
        ? "Switch at least one block today to DSA, aptitude, or HR prep."
        : `${weakest?.subject ?? "DSA"} is trending below your other subjects. Schedule a timed drill next.`,
      tone: "warning",
    },
    {
      id: "insight-2",
      title: missedTasks >= 2 ? "You are behind schedule" : "Consistency is building",
      description: missedTasks >= 2
        ? "Clear one overdue high-priority task before starting any new revision block."
        : `You are on a ${snapshot.streak}-day streak. Protect it by finishing today's first block early.`,
      tone: missedTasks >= 2 ? "warning" : "positive",
    },
    {
      id: "insight-3",
      title: "What you should do next",
      description: examDays <= 5
        ? "Compress theory into shorter blocks and move problem-solving to the front of the evening."
        : snapshot.plannerConfig.strategistActions[0] ?? "Start with your hardest topic while focus is strongest.",
      tone: "neutral",
    },
  ];
}

function generateDiagnosis(snapshot: PlannerSnapshot, subjectPerformance: SubjectPerformance[]): PreparationDiagnosisItem[] {
  const weakest = [...subjectPerformance].sort((a, b) => a.value - b.value)[0]?.subject ?? "DSA";
  const skipped = snapshot.todos.filter((item) => !item.completed).length;

  return [
    {
      id: "diagnosis-1",
      title: `Low focus on ${weakest}`,
      description: `${weakest} needs another high-focus block this week to balance readiness.`,
      tone: "warning",
    },
    {
      id: "diagnosis-2",
      title: skipped >= 3 ? "Missed sessions detected" : "Missed sessions controlled",
      description: skipped >= 3 ? "Use auto-reschedule to push one incomplete task into your lightest day." : "Your backlog is manageable. Keep protecting recovery blocks.",
      tone: skipped >= 3 ? "warning" : "positive",
    },
    {
      id: "diagnosis-3",
      title: "Preparation diagnosis",
      description: snapshot.plannerConfig.overloadWarning ?? sampleDiagnosis[2].description,
      tone: "neutral",
    },
  ];
}

export const [StudyProvider, useStudy] = createContextHook(() => {
  const [snapshot, setSnapshot] = useState<PlannerSnapshot>(defaultSnapshot);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const hasLoadedRef = useRef<boolean>(false);

  const persistMutation = useMutation({
    mutationFn: async (value: PlannerSnapshot) => {
      console.log("[StudyProvider] persist snapshot");
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(value));
      return value;
    },
  });

  useEffect(() => {
    let active = true;

    async function hydrate() {
      console.log("[StudyProvider] hydrate start");
      const stored = await AsyncStorage.getItem(STORAGE_KEY);
      if (!active) {
        return;
      }
      if (stored) {
        const parsed = JSON.parse(stored) as PlannerSnapshot;
        const merged: PlannerSnapshot = {
          ...defaultSnapshot,
          ...parsed,
          plannerConfig: {
            ...defaultSnapshot.plannerConfig,
            ...parsed.plannerConfig,
          },
          playlists: parsed.playlists?.length ? parsed.playlists : buildPlaylists(parsed.selectedMode ?? "balanced-groove"),
          activeNoteId: parsed.activeNoteId ?? parsed.notes?.[0]?.id ?? defaultSnapshot.activeNoteId,
        };
        console.log("[StudyProvider] hydrate success", merged.profile?.email ?? "guest");
        setSnapshot(merged);
      }
      hasLoadedRef.current = true;
      setIsHydrated(true);
    }

    void hydrate();

    return () => {
      active = false;
    };
  }, []);

  const updateSnapshot = useCallback((updater: (current: PlannerSnapshot) => PlannerSnapshot) => {
    setSnapshot((current) => {
      const next = updater(current);
      if (hasLoadedRef.current) {
        persistMutation.mutate(next);
      }
      return next;
    });
  }, [persistMutation]);

  const signIn = useCallback((profile: UserProfile) => {
    console.log("[StudyProvider] signIn", profile.email);
    updateSnapshot((current) => ({ ...current, profile }));
  }, [updateSnapshot]);

  const signOut = useCallback(() => {
    console.log("[StudyProvider] signOut");
    updateSnapshot((current) => ({ ...current, profile: null }));
  }, [updateSnapshot]);

  const updateProfileName = useCallback((name: string) => {
    console.log("[StudyProvider] updateProfileName", name);
    updateSnapshot((current) => ({
      ...current,
      profile: current.profile ? { ...current.profile, name } : current.profile,
    }));
  }, [updateSnapshot]);

  const addTodo = useCallback((todo: Omit<TodoItem, "id">) => {
    console.log("[StudyProvider] addTodo", todo.title);
    updateSnapshot((current) => ({
      ...current,
      todos: [{ ...todo, id: createId("todo") }, ...current.todos],
    }));
  }, [updateSnapshot]);

  const addGeneratedTasks = useCallback((tasks: Omit<TodoItem, "id" | "completed" | "source">[]) => {
    console.log("[StudyProvider] addGeneratedTasks", tasks.length);
    updateSnapshot((current) => ({
      ...current,
      todos: [
        ...tasks.map((task) => ({ ...task, id: createId("todo"), completed: false, source: "ai" as const })),
        ...current.todos,
      ],
    }));
  }, [updateSnapshot]);

  const updateTodo = useCallback((id: string, updates: Partial<Omit<TodoItem, "id">>) => {
    console.log("[StudyProvider] updateTodo", id);
    updateSnapshot((current) => ({
      ...current,
      todos: current.todos.map((todo) => todo.id === id ? { ...todo, ...updates } : todo),
    }));
  }, [updateSnapshot]);

  const toggleTodo = useCallback((id: string) => {
    console.log("[StudyProvider] toggleTodo", id);
    updateSnapshot((current) => {
      const target = current.todos.find((todo) => todo.id === id);
      const nextCompleted = !(target?.completed ?? false);
      return {
        ...current,
        todos: current.todos.map((todo) => todo.id === id ? { ...todo, completed: nextCompleted, dueLabel: nextCompleted ? "Completed" : formatDueLabel(todo.deadlineISO) } : todo),
        streak: nextCompleted ? current.streak + 1 : Math.max(0, current.streak - 1),
        xp: nextCompleted ? current.xp + 20 : Math.max(0, current.xp - 10),
        level: Math.max(1, Math.floor((nextCompleted ? current.xp + 20 : current.xp) / 120) + 1),
        goals: current.goals.map((goal, index) => index === 0 ? {
          ...goal,
          studiedHours: Math.min(goal.targetHours, goal.studiedHours + (nextCompleted ? 1 : 0)),
          progress: Math.min(100, goal.progress + (nextCompleted ? 6 : 0)),
        } : goal),
      };
    });
  }, [updateSnapshot]);

  const addReminder = useCallback((reminder: Omit<ReminderItem, "id">) => {
    console.log("[StudyProvider] addReminder", reminder.title);
    updateSnapshot((current) => ({
      ...current,
      reminders: [{ ...reminder, id: createId("reminder") }, ...current.reminders],
    }));
  }, [updateSnapshot]);

  const updateReminder = useCallback((id: string, updates: Partial<Omit<ReminderItem, "id">>) => {
    console.log("[StudyProvider] updateReminder", id);
    updateSnapshot((current) => ({
      ...current,
      reminders: current.reminders.map((reminder) => reminder.id === id ? { ...reminder, ...updates } : reminder),
    }));
  }, [updateSnapshot]);

  const setPlannerConfig = useCallback((updates: Partial<PlannerConfig>) => {
    console.log("[StudyProvider] setPlannerConfig");
    updateSnapshot((current) => ({
      ...current,
      plannerConfig: { ...current.plannerConfig, ...updates },
    }));
  }, [updateSnapshot]);

  const saveNote = useCallback((note: NoteItem) => {
    console.log("[StudyProvider] saveNote", note.title);
    updateSnapshot((current) => ({
      ...current,
      notes: current.notes.some((entry) => entry.id === note.id) ? current.notes.map((entry) => entry.id === note.id ? note : entry) : [note, ...current.notes],
      activeNoteId: note.id,
    }));
  }, [updateSnapshot]);

  const setActiveNote = useCallback((id: string) => {
    console.log("[StudyProvider] setActiveNote", id);
    updateSnapshot((current) => ({ ...current, activeNoteId: id }));
  }, [updateSnapshot]);

  const addNoteTab = useCallback((title: string) => {
    console.log("[StudyProvider] addNoteTab", title);
    const nextNote: NoteItem = { id: createId("note"), title, content: "", updatedAt: "Saved just now" };
    updateSnapshot((current) => ({
      ...current,
      notes: [...current.notes, nextNote],
      activeNoteId: nextNote.id,
    }));
  }, [updateSnapshot]);

  const renameNoteTab = useCallback((id: string, title: string) => {
    console.log("[StudyProvider] renameNoteTab", id, title);
    updateSnapshot((current) => ({
      ...current,
      notes: current.notes.map((note) => note.id === id ? { ...note, title } : note),
    }));
  }, [updateSnapshot]);

  const deleteNoteTab = useCallback((id: string) => {
    console.log("[StudyProvider] deleteNoteTab", id);
    updateSnapshot((current) => {
      const nextNotes = current.notes.filter((note) => note.id !== id);
      const finalNotes = nextNotes.length > 0 ? nextNotes : defaultSnapshot.notes;
      return {
        ...current,
        notes: finalNotes,
        activeNoteId: finalNotes[0]?.id ?? defaultSnapshot.activeNoteId,
      };
    });
  }, [updateSnapshot]);

  const updateNoteContent = useCallback((id: string, content: string) => {
    console.log("[StudyProvider] updateNoteContent", id, content.length);
    updateSnapshot((current) => ({
      ...current,
      notes: current.notes.map((note) => note.id === id ? { ...note, content, updatedAt: "Saved" } : note),
    }));
  }, [updateSnapshot]);

  const clearNoteContent = useCallback((id: string) => {
    console.log("[StudyProvider] clearNoteContent", id);
    updateNoteContent(id, "");
  }, [updateNoteContent]);

  const addFolder = useCallback((folder: Omit<ResourceFolder, "id">) => {
    console.log("[StudyProvider] addFolder", folder.name);
    updateSnapshot((current) => ({
      ...current,
      folders: [...current.folders, { ...folder, id: createId("folder") }],
    }));
  }, [updateSnapshot]);

  const addResource = useCallback((resource: Omit<ResourceItem, "id">) => {
    console.log("[StudyProvider] addResource", resource.title);
    updateSnapshot((current) => ({
      ...current,
      resources: [{ ...resource, id: createId("resource") }, ...current.resources],
    }));
  }, [updateSnapshot]);

  const updateTimetable = useCallback((items: TimetableClass[]) => {
    console.log("[StudyProvider] updateTimetable", items.length);
    updateSnapshot((current) => ({ ...current, timetable: items }));
  }, [updateSnapshot]);

  const updateLearningPath = useCallback((units: UnitItem[]) => {
    console.log("[StudyProvider] updateLearningPath", units.length);
    updateSnapshot((current) => ({ ...current, learningPath: units }));
  }, [updateSnapshot]);

  const completeLesson = useCallback((unitId: string, lessonId: string) => {
    console.log("[StudyProvider] completeLesson", lessonId);
    updateSnapshot((current) => {
      let xpGain = 0;
      const nextPath = current.learningPath.map(u => {
        if (u.id === unitId) {
          return {
            ...u,
            lessons: u.lessons.map(l => {
              if (l.id === lessonId && !l.completed) {
                xpGain = l.xpReward || 50;
                return { ...l, completed: true };
              }
              return l;
            })
          }
        }
        return u;
      });
      if (xpGain === 0) return current;
      
      const nextXp = current.xp + xpGain;
      const nextMultiplier = Math.min(2.0, (current.successMultiplier || 1.0) + 0.05);

      return {
        ...current,
        learningPath: nextPath,
        xp: nextXp,
        level: Math.max(1, Math.floor(nextXp / 120) + 1),
        streak: current.streak + 1,
        successMultiplier: nextMultiplier,
      };
    });
  }, [updateSnapshot]);

  const rescheduleMissedTasks = useCallback(() => {
    console.log("[StudyProvider] rescheduleMissedTasks");
    const fallbackDays = ["THU", "FRI", "SAT", "SUN"];
    updateSnapshot((current) => {
      const pendingHigh = current.todos.filter((todo) => !todo.completed).slice(0, 3);
      const rescheduled = pendingHigh.map((todo, index) => ({
        id: createId("tt"),
        day: fallbackDays[index] ?? "SUN",
        title: `Recovery block · ${todo.title}`,
        time: ["7:00 PM - 7:45 PM", "7:50 PM - 8:35 PM", "10:00 AM - 10:45 AM"][index] ?? "6:00 PM - 6:45 PM",
        room: "Recovery lane",
        accent: "#FF8B8B",
        duration: "45 min",
        subject: todo.category,
        priority: todo.priority,
        reasoning: "Auto-rescheduled from incomplete work",
      }));
      return {
        ...current,
        timetable: [...current.timetable.filter((item) => item.reasoning !== "Auto-rescheduled from incomplete work"), ...rescheduled],
        plannerConfig: {
          ...current.plannerConfig,
          adaptiveMessage: pendingHigh.length > 0 ? "Missed tasks were rebalanced into lighter remaining slots." : current.plannerConfig.adaptiveMessage,
        },
      };
    });
  }, [updateSnapshot]);

  const updateGoal = useCallback((goal: StudyGoal) => {
    console.log("[StudyProvider] updateGoal", goal.title);
    updateSnapshot((current) => ({
      ...current,
      goals: current.goals.map((entry) => entry.id === goal.id ? goal : entry),
    }));
  }, [updateSnapshot]);

  const toggleFocusMode = useCallback(() => {
    console.log("[StudyProvider] toggleFocusMode");
    updateSnapshot((current) => ({ ...current, focusMode: !current.focusMode }));
  }, [updateSnapshot]);

  const startFocusSession = useCallback(() => {
    console.log("[StudyProvider] startFocusSession");
    updateSnapshot((current) => ({ ...current, focusMode: true }));
  }, [updateSnapshot]);

  const completeFocusSession = useCallback((durationMinutes = 25) => {
    console.log("[StudyProvider] completeFocusSession", durationMinutes);
    updateSnapshot((current) => {
      const nextXp = current.xp + (durationMinutes * 2);
      return {
        ...current,
        focusMode: false,
        completedSessions: current.completedSessions + 1,
        xp: nextXp,
        level: Math.max(1, Math.floor(nextXp / 120) + 1),
        studyLogs: [
          ...(current.studyLogs || []),
          { timestamp: new Date().toISOString(), duration: durationMinutes, type: "focus" }
        ],
      };
    });
  }, [updateSnapshot]);

  const setMode = useCallback((mode: StudyMode) => {
    console.log("[StudyProvider] setMode", mode);
    updateSnapshot((current) => {
      const resolved = mode === "auto" ? computeAutoMode(current) : { mode, reason: getModeMeta(mode).banner };
      return {
        ...current,
        selectedMode: mode,
        modeReason: resolved.reason,
        playlists: buildPlaylists(resolved.mode),
        focusMode: resolved.mode === "deep-focus" || resolved.mode === "interview-mode" ? true : current.focusMode,
      };
    });
  }, [updateSnapshot]);

  const completedCount = useMemo<number>(() => snapshot.todos.filter((todo) => todo.completed).length, [snapshot.todos]);
  const pendingCount = useMemo<number>(() => snapshot.todos.filter((todo) => !todo.completed).length, [snapshot.todos]);

  const subjectPerformance = useMemo<SubjectPerformance[]>(() => {
    const categories = Array.from(new Set(snapshot.todos.map((todo) => todo.category)));
    if (categories.length === 0) {
      return sampleSubjectPerformance;
    }
    return categories.map((category, index) => {
      const subjectTodos = snapshot.todos.filter((todo) => todo.category === category);
      const done = subjectTodos.filter((todo) => todo.completed).length;
      const total = Math.max(subjectTodos.length, 1);
      return {
        subject: category.length > 12 ? category.slice(0, 12) : category,
        value: Math.max(24, Math.min(100, Math.round((done / total) * 100) + 22 + index * 5)),
      };
    });
  }, [snapshot.todos]);

  const resolvedMode = useMemo<StudyMode>(() => {
    if (snapshot.selectedMode === "auto") {
      return computeAutoMode(snapshot).mode;
    }
    return snapshot.selectedMode;
  }, [snapshot]);

  const modeMeta = useMemo(() => getModeMeta(resolvedMode), [resolvedMode]);
  const activeNote = useMemo<NoteItem>(() => snapshot.notes.find((note) => note.id === snapshot.activeNoteId) ?? snapshot.notes[0] ?? defaultSnapshot.notes[0], [snapshot.activeNoteId, snapshot.notes]);
  const dailyPlan = useMemo<DailyPlanItem[]>(() => generateTodayPlan(snapshot), [snapshot]);

  const progressData = useMemo<ProgressPoint[]>(() => {
    const boost = Math.min(14, Math.round(completedCount * 1.8));
    return sampleProgress.map((point, index) => ({ ...point, value: Math.min(100, point.value + boost + index) }));
  }, [completedCount]);

  const studyTimeData = useMemo<TimeDistributionItem[]>(() => {
    if (subjectPerformance.length === 0) {
      return sampleStudyTime;
    }
    const colors = ["#6BE39A", "#F4B466", "#7EC8FF", "#D8A8FF", "#FF8B8B"];
    return subjectPerformance.map((item, index) => ({
      label: item.subject,
      value: Math.max(2, Math.round(item.value / 12)),
      color: colors[index % colors.length],
    }));
  }, [subjectPerformance]);

  const syllabusProgress = useMemo(() => computeSyllabusCoverage(snapshot), [snapshot]);
  const readinessScore = useMemo(() => computeReadinessScore(snapshot, subjectPerformance), [snapshot, subjectPerformance]);
  const insights = useMemo<StudyInsight[]>(() => generateInsights(snapshot, subjectPerformance), [snapshot, subjectPerformance]);
  const nextActionText = useMemo<string>(() => insights[2]?.description ?? "Stay consistent today.", [insights]);
  const preparationDiagnosis = useMemo<PreparationDiagnosisItem[]>(() => generateDiagnosis(snapshot, subjectPerformance), [snapshot, subjectPerformance]);
  const badges = useMemo<BadgeItem[]>(() => sampleBadges, []);
  const behavioralInsights = useMemo(() => {
    const logs = snapshot.studyLogs || [];
    const hourCounts: Record<number, number> = {};
    logs.forEach(log => {
      const hour = new Date(log.timestamp).getHours();
      hourCounts[hour] = (hourCounts[hour] || 0) + 1;
    });
    
    let maxHour = 9;
    let maxCount = 0;
    Object.entries(hourCounts).forEach(([h, count]) => {
      if (count > maxCount) {
        maxCount = count;
        maxHour = parseInt(h);
      }
    });

    const subjAcc: Record<string, { total: number; done: number }> = {};
    snapshot.todos.forEach(t => {
      if (!subjAcc[t.category]) subjAcc[t.category] = { total: 0, done: 0 };
      subjAcc[t.category].total++;
      if (t.completed) subjAcc[t.category].done++;
    });
    
    let weakest = "DSA";
    let lowestRate = 1.1;
    Object.entries(subjAcc).forEach(([subj, data]) => {
      const rate = data.done / data.total;
      if (rate < lowestRate) {
        lowestRate = rate;
        weakest = subj;
      }
    });

    return {
      peakFocusHour: `${maxHour}:00 - ${maxHour + 1}:00`,
      weakestSubject: weakest,
      consistencyTrend: (snapshot.successMultiplier || 1.0) > 1.2 ? "Upward" : (snapshot.successMultiplier || 1.0) < 0.8 ? "Declining" : "Stable",
      recoveryModeActive: snapshot.streak === 0 && dailyPlan.length > 0,
    };
  }, [snapshot.studyLogs, snapshot.todos, snapshot.successMultiplier, snapshot.streak, dailyPlan.length]);

  const streakRiskText = useMemo<string>(() => pendingCount > 2 ? "Complete today’s top task or your streak loses momentum." : "Your streak is stable. Finish one more task to reinforce it.", [pendingCount]);

  return useMemo(() => ({
    ...snapshot,
    resolvedMode,
    modeMeta,
    activeNote,
    completedCount,
    pendingCount,
    isHydrated,
    signIn,
    signOut,
    updateProfileName,
    addTodo,
    addGeneratedTasks,
    updateTodo,
    toggleTodo,
    addReminder,
    updateReminder,
    setPlannerConfig,
    saveNote,
    setActiveNote,
    addNoteTab,
    renameNoteTab,
    deleteNoteTab,
    updateNoteContent,
    clearNoteContent,
    addFolder,
    addResource,
    updateTimetable,
    rescheduleMissedTasks,
    updateGoal,
    toggleFocusMode,
    startFocusSession,
    completeFocusSession,
    setMode,
    dailyPlan,
    progressData,
    subjectPerformance,
    studyTimeData,
    syllabusProgress,
    readinessScore,
    insights,
    nextActionText,
    preparationDiagnosis,
    badges,
    streakRiskText,
    updateLearningPath,
    completeLesson,
    behavioralInsights,
  }), [
    activeNote,
    addFolder,
    addGeneratedTasks,
    addNoteTab,
    addReminder,
    addResource,
    addTodo,
    badges,
    clearNoteContent,
    completeFocusSession,
    completedCount,
    dailyPlan,
    deleteNoteTab,
    insights,
    isHydrated,
    modeMeta,
    nextActionText,
    pendingCount,
    preparationDiagnosis,
    progressData,
    readinessScore,
    renameNoteTab,
    rescheduleMissedTasks,
    resolvedMode,
    saveNote,
    setActiveNote,
    setMode,
    setPlannerConfig,
    signIn,
    signOut,
    snapshot,
    startFocusSession,
    streakRiskText,
    studyTimeData,
    subjectPerformance,
    syllabusProgress,
    toggleFocusMode,
    toggleTodo,
    updateGoal,
    updateNoteContent,
    updateProfileName,
    updateReminder,
    updateTimetable,
    updateTodo,
    updateLearningPath,
    completeLesson,
    behavioralInsights,
  ]);
});
