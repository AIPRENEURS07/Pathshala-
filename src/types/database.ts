export type Role = "student" | "guardian";
export type ExamType = "jee" | "neet" | "upsc" | "nda" | "boards" | "other";
export type TestType = "diagnostic" | "chapter" | "weekly" | "monthly" | "custom";
export type MistakeType = "concept" | "formula" | "silly" | "misread" | "panic" | "unattempted";
export type Confidence = "sure" | "maybe" | "guessing";
export type Relationship = "parent" | "sibling" | "mentor" | "teacher" | "friend";
export type LinkStatus = "pending" | "active" | "revoked";
export type DoubtStatus = "active" | "resolved";

export interface Profile {
  id: string;
  full_name: string;
  role: Role;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface Goal {
  id: string;
  user_id: string;
  exam_type: ExamType;
  exam_date: string;
  target_rank: string | null;
  target_college: string | null;
  daily_hours_target: number;
  created_at: string;
  updated_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  name: string;
  color: string;
  target_hours_daily: number;
  sort_order: number;
}

export interface DailyLog {
  id: string;
  user_id: string;
  log_date: string;
  mood: number | null;
  sleep_hours: number | null;
  problems_solved: number;
  win_of_day: string | null;
  waste_of_day: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface LogEntry {
  id: string;
  log_id: string;
  subject_id: string;
  hours: number;
  chapter: string | null;
}

export interface Test {
  id: string;
  user_id: string;
  title: string;
  test_type: TestType;
  total_marks: number;
  score: number | null;
  duration_minutes: number | null;
  time_taken_seconds: number | null;
  test_date: string;
  subjects: string[];
  chapters: string[];
  created_at: string;
}

export interface TestQuestion {
  id: string;
  test_id: string;
  question_number: number;
  subject: string | null;
  chapter: string | null;
  question_type: "mcq" | "numerical" | null;
  question_text: string | null;
  options: string[] | null;
  correct_answer: string | null;
  student_answer: string | null;
  is_correct: boolean | null;
  confidence: Confidence | null;
  marks_awarded: number;
  marks_possible: number;
  solution_image_url: string | null;
  solution_hint: string | null;
}

export interface ErrorLogEntry {
  id: string;
  user_id: string;
  test_question_id: string | null;
  subject: string;
  chapter: string | null;
  mistake_type: MistakeType | null;
  what_went_wrong: string | null;
  correct_approach: string | null;
  re_attempted: boolean;
  re_attempt_date: string | null;
  created_at: string;
}

export interface GuardianLink {
  id: string;
  student_id: string;
  guardian_id: string | null;
  guardian_email: string;
  relationship: Relationship | null;
  status: LinkStatus;
  invite_code: string;
  created_at: string;
}

export interface Doubt {
  id: string;
  user_id: string;
  subject: string;
  chapter: string | null;
  title: string;
  description: string | null;
  image_url: string | null;
  status: DoubtStatus;
  resolved_at: string | null;
  created_at: string;
}

export interface DoubtAnswer {
  id: string;
  doubt_id: string;
  user_id: string;
  answer_text: string;
  upvotes: number;
  is_best_answer: boolean;
  created_at: string;
}

export interface NotificationPrefs {
  user_id: string;
  daily_reminder: boolean;
  reminder_time: string;
  weekly_test_reminder: boolean;
  drift_alerts: boolean;
  guardian_reports: boolean;
}

// Computed/view types
export interface UserStreak {
  user_id: string;
  best_streak: number;
  current_streak: number | null;
}

export interface WeeklyStats {
  user_id: string;
  week_start: string;
  days_logged: number;
  avg_sleep: number | null;
  total_problems: number;
  avg_mood: number | null;
  total_hours: number;
}
