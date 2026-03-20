export interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  createdAt: string;
}

export interface NoteRecord {
  id: string;
  userId: string;
  title: string;
  content: string;
  updatedAt: string;
}

export interface TimetableRecord {
  id: string;
  userId: string;
  sourceFileName: string;
  extractedText: string;
  classes: Array<{
    day: string;
    title: string;
    time: string;
    room: string;
  }>;
  updatedAt: string;
}

export interface ResourceRecord {
  id: string;
  userId: string;
  folder: string;
  title: string;
  type: "pdf" | "video" | "audio" | "link";
  url: string;
  createdAt: string;
}

export interface TodoRecord {
  id: string;
  userId: string;
  title: string;
  completed: boolean;
  dueLabel: string;
  source: "manual" | "ai";
}

export interface ReminderRecord {
  id: string;
  userId: string;
  title: string;
  dueDate: string;
  priority: "low" | "medium" | "high";
}
