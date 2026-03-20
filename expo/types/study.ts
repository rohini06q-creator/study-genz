export type StudyIntensity = "deep" | "light" | "review";
export type ResourceType = "pdf" | "video" | "audio" | "link" | "code";
export type TodoSource = "manual" | "ai" | "planner" | "adaptive";
export type TaskPriority = "low" | "medium" | "high";
export type StudyMode = "auto" | "late-night-focus" | "high-energy-boost" | "deep-focus" | "calm-prep" | "balanced-groove" | "interview-mode";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
}

export interface TodoItem {
  id: string;
  title: string;
  completed: boolean;
  dueLabel: string;
  category: string;
  source: TodoSource;
  priority: TaskPriority;
  deadlineISO?: string;
  linkedNoteId?: string;
}

export interface LessonItem {
  id: string;
  title: string;
  difficulty: "easy" | "medium" | "hard" | "revision";
  completed: boolean;
  xpReward?: number;
}

export interface UnitItem {
  id: string;
  unit: string;
  lessons: LessonItem[];
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface ResourceFolder {
  id: string;
  name: string;
  accent: string;
  description?: string;
}

export interface ResourceItem {
  id: string;
  folderId: string;
  title: string;
  type: ResourceType;
  url: string;
  meta: string;
  subject?: string;
}

export interface TimetableClass {
  id: string;
  day: string;
  title: string;
  time: string;
  room: string;
  accent: string;
  duration?: string;
  subject?: string;
  priority?: TaskPriority;
  reasoning?: string;
}

export interface ReminderItem {
  id: string;
  title: string;
  subject: string;
  dueDate: string;
  priority: TaskPriority;
  dueISO?: string;
}

export interface StudyGoal {
  id: string;
  title: string;
  progress: number;
  targetHours: number;
  studiedHours: number;
  intensity: StudyIntensity;
}

export interface PlaylistItem {
  id: string;
  service: string;
  subtitle: string;
  url: string;
  accent: string;
}

export interface DailyPlanItem {
  id: string;
  title: string;
  block: string;
  priority: TaskPriority;
  subject: string;
  durationMinutes?: number;
}

export interface ProgressPoint {
  label: string;
  value: number;
}

export interface SubjectPerformance {
  subject: string;
  value: number;
}

export interface TimeDistributionItem {
  label: string;
  value: number;
  color: string;
}

export interface StudyInsight {
  id: string;
  title: string;
  description: string;
  tone: "neutral" | "warning" | "positive" | "recovery";
}

export interface PreparationDiagnosisItem {
  id: string;
  title: string;
  description: string;
  tone: "warning" | "positive" | "neutral" | "recovery";
}

export interface BadgeItem {
  id: string;
  title: string;
  description: string;
}

export interface PlannerConfig {
  syllabusText: string;
  syllabusFileName: string;
  examDateISO?: string;
  interviewDateISO?: string;
  strategistSummary: string;
  strategistWhy: string[];
  strategistActions: string[];
  overloadWarning?: string;
  adaptiveMessage?: string;
}

export interface PlannerSnapshot {
  profile: UserProfile | null;
  todos: TodoItem[];
  notes: NoteItem[];
  activeNoteId: string;
  folders: ResourceFolder[];
  resources: ResourceItem[];
  timetable: TimetableClass[];
  reminders: ReminderItem[];
  goals: StudyGoal[];
  playlists: PlaylistItem[];
  focusMode: boolean;
  selectedMode: StudyMode;
  modeReason: string;
  streak: number;
  xp: number;
  level: number;
  completedSessions: number;
  learningPath: UnitItem[];
  plannerConfig: PlannerConfig;
  successMultiplier: number;
  studyLogs: { timestamp: string; duration: number; type: string }[];
}
