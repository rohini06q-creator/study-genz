import type {
  BadgeItem,
  DailyPlanItem,
  NoteItem,
  PlannerSnapshot,
  PlaylistItem,
  PreparationDiagnosisItem,
  ProgressPoint,
  ReminderItem,
  ResourceFolder,
  ResourceItem,
  StudyGoal,
  SubjectPerformance,
  TimeDistributionItem,
  TimetableClass,
  TodoItem,
  UnitItem,
} from "@/types/study";

export const defaultTodos: TodoItem[] = [
  {
    id: "todo-1",
    title: "Revise BFS and DFS patterns",
    completed: false,
    dueLabel: "Today · 6:00 PM",
    category: "DSA",
    source: "ai",
    priority: "high",
    deadlineISO: "2026-03-20T18:00:00.000Z",
  },
  {
    id: "todo-2",
    title: "Complete DBMS normalization recap",
    completed: true,
    dueLabel: "Completed",
    category: "DBMS",
    source: "manual",
    priority: "medium",
    deadlineISO: "2026-03-19T16:00:00.000Z",
  },
  {
    id: "todo-3",
    title: "Practice 20 aptitude questions",
    completed: false,
    dueLabel: "Tomorrow · 8:30 AM",
    category: "Aptitude",
    source: "planner",
    priority: "high",
    deadlineISO: "2026-03-21T08:30:00.000Z",
  },
  {
    id: "todo-4",
    title: "Review OS process scheduling notes",
    completed: false,
    dueLabel: "Sat · 4:00 PM",
    category: "OS",
    source: "manual",
    priority: "medium",
    deadlineISO: "2026-03-22T16:00:00.000Z",
  },
];

export const defaultNotes: NoteItem[] = [
  {
    id: "note-main",
    title: "Main Notes",
    content: "Jot down reminders, study ideas, or quick takeaways...",
    updatedAt: "Saved just now",
  },
  {
    id: "note-interview",
    title: "Interview Sprint",
    content: "Focus on arrays, strings, HR questions, and short CN revision before the interview round.",
    updatedAt: "Saved 5 min ago",
  },
];

export const defaultFolders: ResourceFolder[] = [
  { id: "folder-dsa", name: "DSA", accent: "#6BE39A", description: "Problem solving foundation" },
  { id: "folder-os", name: "OS", accent: "#F4B466", description: "Processes, memory, and scheduling" },
  { id: "folder-dbms", name: "DBMS", accent: "#7EC8FF", description: "Queries, indexing, and normalization" },
  { id: "folder-cn", name: "CN", accent: "#D8A8FF", description: "Protocols, layers, and transport" },
  { id: "folder-aptitude", name: "Aptitude", accent: "#FF8B8B", description: "Speed, accuracy, and timed sets" },
];

export const defaultResources: ResourceItem[] = [
  {
    id: "resource-1",
    folderId: "folder-dsa",
    title: "Blind 75 roadmap",
    type: "pdf",
    url: "https://leetcode.com/discuss/general-discussion/460599/blind-75-leetcode-questions",
    meta: "Roadmap · Must finish before interview",
    subject: "DSA",
  },
  {
    id: "resource-2",
    folderId: "folder-dbms",
    title: "Normalization quick review",
    type: "video",
    url: "https://www.youtube.com/watch?v=GFQaEYEc8_8",
    meta: "YouTube · 18 min sprint",
    subject: "DBMS",
  },
  {
    id: "resource-3",
    folderId: "folder-cn",
    title: "OSI vs TCP/IP comparison",
    type: "link",
    url: "https://www.cloudflare.com/learning/ddos/glossary/open-systems-interconnection-model-osi/",
    meta: "Reference link",
    subject: "CN",
  },
  {
    id: "resource-4",
    folderId: "folder-dsa",
    title: "Code practice: arrays and hashing",
    type: "code",
    url: "https://neetcode.io/roadmap",
    meta: "Code practice path",
    subject: "DSA",
  },
  {
    id: "resource-5",
    folderId: "folder-aptitude",
    title: "Quant speed drill",
    type: "code",
    url: "https://www.hackerrank.com/domains/mathematics",
    meta: "Timed coding-style aptitude practice",
    subject: "Aptitude",
  },
];

export const defaultTimetable: TimetableClass[] = [
  { id: "tt-1", day: "MON", title: "DSA Problem Solving", time: "6:00 PM - 7:30 PM", room: "Focus desk", accent: "#6BE39A", duration: "90 min", subject: "DSA", priority: "high", reasoning: "Interview-focused prep" },
  { id: "tt-2", day: "TUE", title: "DBMS SQL + Theory", time: "7:00 PM - 8:15 PM", room: "Workbench", accent: "#7EC8FF", duration: "75 min", subject: "DBMS", priority: "medium", reasoning: "Balances core syllabus" },
  { id: "tt-3", day: "WED", title: "Operating Systems Revision", time: "6:15 PM - 7:15 PM", room: "Desk", accent: "#F4B466", duration: "60 min", subject: "OS", priority: "medium", reasoning: "Medium-weight theory revision" },
  { id: "tt-4", day: "THU", title: "Aptitude Timed Practice", time: "8:00 PM - 9:00 PM", room: "Sprint room", accent: "#FF8B8B", duration: "60 min", subject: "Aptitude", priority: "high", reasoning: "Important for placement rounds" },
  { id: "tt-5", day: "FRI", title: "Computer Networks Concepts", time: "6:30 PM - 7:30 PM", room: "Home", accent: "#D8A8FF", duration: "60 min", subject: "CN", priority: "medium", reasoning: "Keeps CN active without overload" },
  { id: "tt-6", day: "SAT", title: "Mock Interview + DSA", time: "10:00 AM - 12:00 PM", room: "Interview bay", accent: "#6BE39A", duration: "120 min", subject: "DSA", priority: "high", reasoning: "High-value interview rehearsal" },
  { id: "tt-7", day: "SUN", title: "Weekly Consolidation", time: "5:00 PM - 6:00 PM", room: "Review desk", accent: "#7EC8FF", duration: "60 min", subject: "DBMS", priority: "low", reasoning: "Wrap-up and rescheduling buffer" },
];

export const defaultReminders: ReminderItem[] = [
  {
    id: "reminder-1",
    title: "Aptitude Online Test",
    subject: "Aptitude",
    dueDate: "Tomorrow · 9:00 AM",
    priority: "high",
    dueISO: "2026-03-21T09:00:00.000Z",
  },
  {
    id: "reminder-2",
    title: "Campus interview round",
    subject: "DSA",
    dueDate: "Mar 24 · 11:00 AM",
    priority: "high",
    dueISO: "2026-03-24T11:00:00.000Z",
  },
];

export const defaultGoals: StudyGoal[] = [
  {
    id: "goal-1",
    title: "Daily deep work",
    progress: 72,
    targetHours: 4,
    studiedHours: 3,
    intensity: "deep",
  },
  {
    id: "goal-2",
    title: "Interview readiness week",
    progress: 52,
    targetHours: 18,
    studiedHours: 10,
    intensity: "review",
  },
];

export const defaultPlaylists: PlaylistItem[] = [
  {
    id: "playlist-1",
    service: "Spotify",
    subtitle: "Focus playlists",
    url: "https://spotify.com",
    accent: "#35C75A",
  },
  {
    id: "playlist-2",
    service: "YouTube",
    subtitle: "Study music",
    url: "https://youtube.com",
    accent: "#FF5B5B",
  },
  {
    id: "playlist-3",
    service: "Apple Music",
    subtitle: "Productivity mixes",
    url: "https://music.apple.com",
    accent: "#B893FF",
  },
];

export const sampleProgress: ProgressPoint[] = [
  { label: "Mon", value: 46 },
  { label: "Tue", value: 53 },
  { label: "Wed", value: 57 },
  { label: "Thu", value: 65 },
  { label: "Fri", value: 73 },
  { label: "Sat", value: 79 },
  { label: "Sun", value: 86 },
];

export const sampleSubjectPerformance: SubjectPerformance[] = [
  { subject: "DSA", value: 48 },
  { subject: "OS", value: 63 },
  { subject: "DBMS", value: 71 },
  { subject: "CN", value: 58 },
  { subject: "Aptitude", value: 54 },
];

export const sampleStudyTime: TimeDistributionItem[] = [
  { label: "DSA", value: 8, color: "#6BE39A" },
  { label: "OS", value: 4, color: "#F4B466" },
  { label: "DBMS", value: 5, color: "#7EC8FF" },
  { label: "CN", value: 3, color: "#D8A8FF" },
  { label: "Aptitude", value: 4, color: "#FF8B8B" },
];

export const sampleDailyPlan: DailyPlanItem[] = [
  { id: "daily-1", title: "Solve two DSA graph sets", block: "5:00 PM - 6:15 PM", priority: "high", subject: "DSA", durationMinutes: 75 },
  { id: "daily-2", title: "Revise DBMS transactions", block: "6:30 PM - 7:15 PM", priority: "medium", subject: "DBMS", durationMinutes: 45 },
  { id: "daily-3", title: "Timed aptitude sprint", block: "8:00 PM - 8:30 PM", priority: "high", subject: "Aptitude", durationMinutes: 30 },
];

export const sampleDiagnosis: PreparationDiagnosisItem[] = [
  { id: "diag-1", title: "Low focus on DSA", description: "Your high-priority DSA work is underrepresented compared with interview urgency.", tone: "warning" },
  { id: "diag-2", title: "Missed sessions detected", description: "Use the planner buffer block to auto-reschedule incomplete work.", tone: "neutral" },
  { id: "diag-3", title: "Too much time on easier topics", description: "Shift at least one light session toward timed problem-solving.", tone: "warning" },
];

export const sampleBadges: BadgeItem[] = [
  { id: "badge-1", title: "Consistency King", description: "Finish one priority task daily for 5 days" },
  { id: "badge-2", title: "DSA Master", description: "Complete 3 focused DSA sessions this week" },
  { id: "badge-3", title: "Interview Ready", description: "Maintain readiness above 75 before interview day" },
];

export const defaultSnapshot: PlannerSnapshot = {
  profile: null,
  todos: defaultTodos,
  notes: defaultNotes,
  activeNoteId: "note-main",
  folders: defaultFolders,
  resources: defaultResources,
  timetable: defaultTimetable,
  reminders: defaultReminders,
  goals: defaultGoals,
  playlists: defaultPlaylists,
  focusMode: false,
  selectedMode: "balanced-groove",
  modeReason: "Balanced workload detected. Maintain steady pace.",
  streak: 3,
  xp: 180,
  level: 4,
  completedSessions: 6,
  learningPath: [],
  successMultiplier: 1.0,
  studyLogs: [],
  plannerConfig: {
    syllabusText: "Unit 1: Arrays, strings, hashing. Unit 2: Trees, graphs, BFS, DFS. Unit 3: DBMS normalization, transactions, SQL joins. Unit 4: Operating Systems processes, scheduling, deadlocks. Unit 5: Computer Networks protocols, OSI, TCP, routing. Unit 6: Aptitude arithmetic, probability, speed maths.",
    syllabusFileName: "cs-placement-syllabus.pdf",
    examDateISO: "2026-03-28T09:00:00.000Z",
    interviewDateISO: "2026-03-24T11:00:00.000Z",
    strategistSummary: "DSA and Aptitude are front-loaded because the interview arrives before the full exam. Theory topics are spread to prevent overload.",
    strategistWhy: ["DSA prioritized due to interview proximity", "Aptitude inserted twice to improve speed under pressure", "Sunday kept lighter as a recovery and reschedule buffer"],
    strategistActions: ["Finish one DSA block before 7 PM", "Use Saturday for a mock interview", "Review missed theory sessions on Sunday"],
    overloadWarning: "Your schedule is tight across the next 4 days. Keep theory blocks shorter than 75 minutes.",
    adaptiveMessage: "If you miss a task, it will be pushed into the nearest lower-load day.",
  },
};
