"use client";

import { useState, useEffect } from "react";
import {
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  Flame,
  TrendingUp,
  TrendingDown,
  Lightbulb,
  Clock,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const MOOD_EMOJIS: Record<number, string> = { 1: "😔", 2: "😐", 3: "😊", 4: "😄", 5: "🔥" };

interface StudentData {
  studentName: string;
  examType: string;
  daysLeft: number;
  weekHours: number;
  weekTarget: number;
  streak: number;
  bestStreak: number;
  lastTestScore: number | null;
  lastTestTitle: string | null;
  lastLogTime: string | null;
  status: "ontrack" | "concern" | "critical";
  logs: LogRow[];
  subjectHealth: SubjHealth[];
  weekDots: boolean[];
}

interface LogRow {
  date: string;
  logged: boolean;
  hours?: string;
  split?: string;
  mood?: string;
  sleep?: string;
  win?: string;
}

interface SubjHealth {
  name: string;
  hours: number;
  color: string;
  pct: number;
  status: string;
  statusColor: string;
}

const STATUS_CONFIGS = {
  ontrack: {
    bg: "#F0FDF4", border: "#22C55E", icon: CheckCircle, iconColor: "#22C55E",
  },
  concern: {
    bg: "#FFFBEB", border: "#EAB308", icon: AlertTriangle, iconColor: "#EAB308",
  },
  critical: {
    bg: "#FEF2F2", border: "#EF4444", icon: AlertCircle, iconColor: "#EF4444",
  },
};

function useGuardianData() {
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [noLink, setNoLink] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Find active guardian link
      const { data: link } = await supabase
        .from("guardian_links")
        .select("student_id")
        .eq("guardian_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();

      if (!link) {
        if (!cancelled) {
          setNoLink(true);
          setLoading(false);
        }
        return;
      }

      const studentId = link.student_id;
      const today = new Date().toISOString().split("T")[0];
      const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0];

      const [profileRes, goalRes, subjectsRes, logsRes, streakRes, testRes] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("id", studentId).single(),
        supabase.from("goals").select("*").eq("user_id", studentId).limit(1).single(),
        supabase.from("subjects").select("*").eq("user_id", studentId).order("sort_order"),
        supabase.from("daily_logs").select("*, log_entries(hours, subject_id)").eq("user_id", studentId).gte("log_date", weekAgo).lte("log_date", today).order("log_date", { ascending: false }),
        supabase.from("user_streaks").select("current_streak, best_streak").eq("user_id", studentId).limit(1).single(),
        supabase.from("tests").select("score, total_marks, title, test_date").eq("user_id", studentId).order("test_date", { ascending: false }).limit(1).single(),
      ]);

      const studentName = profileRes.data?.full_name || "Student";
      const goal = goalRes.data;
      const subjects = subjectsRes.data || [];
      const weekLogs = logsRes.data || [];
      const dailyTarget = goal?.daily_hours_target || 8;

      const examDate = goal?.exam_date || "";
      const daysLeft = examDate ? Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000)) : 0;

      // Build logs for display (last 7 days)
      const last7Days: LogRow[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(Date.now() - i * 86400000);
        const dateStr = d.toISOString().split("T")[0];
        const dayLabel = d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
        const log = weekLogs.find((l) => l.log_date === dateStr);

        if (log) {
          const entries = (log.log_entries || []) as Array<{ hours: number; subject_id: string }>;
          const totalH = entries.reduce((s, e) => s + (e.hours || 0), 0);
          const h = Math.floor(totalH);
          const m = Math.round((totalH - h) * 60);

          // Build subject split string
          const splitParts = subjects.map((subj) => {
            const subjHours = entries.filter((e) => e.subject_id === subj.id).reduce((s, e) => s + (e.hours || 0), 0);
            if (subjHours <= 0) return null;
            return `${subj.name} ${subjHours.toFixed(1)}h`;
          }).filter(Boolean);

          last7Days.push({
            date: dayLabel,
            logged: true,
            hours: `${h}h ${m > 0 ? m + "m" : "00m"}`,
            split: splitParts.join(" · "),
            mood: log.mood ? MOOD_EMOJIS[log.mood] || "" : "",
            sleep: log.sleep_hours ? `${log.sleep_hours}h` : "",
            win: log.win_of_day || "",
          });
        } else {
          last7Days.push({ date: dayLabel, logged: false });
        }
      }

      // Week total hours
      const weekHours = weekLogs.reduce((total, log) => {
        const entries = (log.log_entries || []) as Array<{ hours: number }>;
        return total + entries.reduce((s, e) => s + (e.hours || 0), 0);
      }, 0);

      // Subject health
      const subjHoursMap = new Map<string, number>();
      weekLogs.forEach((log) => {
        const entries = (log.log_entries || []) as Array<{ hours: number; subject_id: string }>;
        entries.forEach((e) => {
          subjHoursMap.set(e.subject_id, (subjHoursMap.get(e.subject_id) || 0) + (e.hours || 0));
        });
      });

      const totalSubjHours = Array.from(subjHoursMap.values()).reduce((s, h) => s + h, 0) || 1;
      const avgSubjHours = totalSubjHours / Math.max(subjects.length, 1);

      const subjectHealth: SubjHealth[] = subjects.map((s) => {
        const hours = subjHoursMap.get(s.id) || 0;
        const pct = Math.round((hours / totalSubjHours) * 100);
        const isLow = hours < avgSubjHours * 0.5;
        return {
          name: s.name,
          hours,
          color: s.color,
          pct,
          status: isLow ? "Needs attention" : "On track",
          statusColor: isLow ? "text-warning" : "text-accent",
        };
      });

      // Determine status
      const currentStreak = streakRes.data?.current_streak || 0;
      const daysLogged = weekLogs.length;
      let status: "ontrack" | "concern" | "critical" = "ontrack";
      if (currentStreak === 0 && daysLogged < 2) status = "critical";
      else if (weekHours < dailyTarget * 3 || daysLogged < 4) status = "concern";

      // Week dots (Mon-Sun)
      const weekDots: boolean[] = [];
      const dayOfWeek = new Date().getDay();
      const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() - mondayOffset + i);
        const dateStr = d.toISOString().split("T")[0];
        weekDots.push(weekLogs.some((l) => l.log_date === dateStr));
      }

      // Last log time
      const lastLog = weekLogs[0];
      let lastLogTime: string | null = null;
      if (lastLog) {
        const diffH = Math.floor((Date.now() - new Date(lastLog.created_at).getTime()) / 3600000);
        lastLogTime = diffH < 1 ? "just now" : diffH < 24 ? `${diffH} hours ago` : `${Math.floor(diffH / 24)} days ago`;
      }

      const lastTest = testRes.data;
      const lastTestScore = lastTest?.score && lastTest?.total_marks
        ? Math.round((lastTest.score / lastTest.total_marks) * 100)
        : null;

      if (cancelled) return;

      setData({
        studentName,
        examType: goal?.exam_type?.toUpperCase() || "Exam",
        daysLeft,
        weekHours,
        weekTarget: dailyTarget * 7,
        streak: currentStreak,
        bestStreak: streakRes.data?.best_streak || 0,
        lastTestScore,
        lastTestTitle: lastTest?.title || null,
        lastLogTime,
        status,
        logs: last7Days,
        subjectHealth,
        weekDots,
      });
      setLoading(false);
    }

    load();
    return () => { cancelled = true; };
  }, []);

  return { data, loading, noLink };
}

// -- Components --

function StatusBanner({ status, studentName, data }: { status: "ontrack" | "concern" | "critical"; studentName: string; data: StudentData }) {
  const config = STATUS_CONFIGS[status];
  const Icon = config.icon;

  const messages = {
    ontrack: {
      title: `${studentName} is on track this week.`,
      sub: `${data.streak}-day streak. ${Math.round(data.weekHours)} hours studied.`,
    },
    concern: {
      title: "Some areas need attention this week.",
      sub: `Only ${Math.round(data.weekHours)} hours studied vs ${data.weekTarget}h target.`,
    },
    critical: {
      title: `${studentName} hasn't been logging consistently.`,
      sub: "Streak broken. Consider checking in gently.",
    },
  };

  const msg = messages[status];

  return (
    <div className="flex items-start gap-4 p-5 rounded-xl border-l-4 animate-fade-in"
      style={{ background: config.bg, borderLeftColor: config.border }}
    >
      <Icon size={24} style={{ color: config.iconColor }} className="shrink-0 mt-0.5" />
      <div>
        <div className="text-sm font-semibold text-text-primary">{msg.title}</div>
        <div className="text-xs text-text-secondary mt-0.5">{msg.sub}</div>
      </div>
    </div>
  );
}

function WeekCards({ data }: { data: StudentData }) {
  const wH = Math.floor(data.weekHours);
  const wM = Math.round((data.weekHours - wH) * 60);
  const pct = Math.min(100, Math.round((data.weekHours / data.weekTarget) * 100));

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "60ms" }}>
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">This Week&apos;s Study</span>
        <div className="text-3xl font-bold font-mono text-text-primary mt-2">{wH}h {wM > 0 ? `${wM}m` : ""}</div>
        <div className="text-xs text-text-secondary mt-1">Target: {data.weekTarget}h</div>
        <div className="h-1.5 bg-border rounded-full overflow-hidden mt-2">
          <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "120ms" }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">Current Streak</span>
          <Flame size={16} className="text-warning" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-bold font-mono text-text-primary">{data.streak}</span>
          <span className="text-sm text-text-secondary">days</span>
        </div>
        <div className="flex items-center gap-1.5 mt-3">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <span className={`w-3 h-3 rounded-full ${data.weekDots[i] ? "bg-success" : "bg-border"}`} />
              <span className="text-[9px] text-text-secondary">{d}</span>
            </div>
          ))}
        </div>
        <div className="text-xs text-text-secondary mt-2">Best streak: {data.bestStreak} days</div>
      </div>

      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "180ms" }}>
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">Last Test Score</span>
        {data.lastTestScore !== null ? (
          <>
            <div className="text-3xl font-bold font-mono text-text-primary mt-2">{data.lastTestScore}%</div>
            <div className="text-xs text-text-secondary mt-1">{data.lastTestTitle}</div>
          </>
        ) : (
          <>
            <div className="text-xl font-bold text-text-secondary mt-2">—</div>
            <div className="text-xs text-text-secondary mt-1">No tests taken yet</div>
          </>
        )}
      </div>
    </div>
  );
}

function LogFeed({ logs }: { logs: LogRow[] }) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "240ms" }}>
      <h3 className="text-sm font-semibold text-text-primary mb-4">Recent Daily Logs</h3>
      <div className="space-y-2.5">
        {logs.map((log, i) => (
          <div key={i}
            className={`rounded-lg p-3 animate-fade-in ${!log.logged ? "bg-danger/5 border border-danger/20" : "border border-border"}`}
            style={{ animationDelay: `${280 + i * 40}ms` }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-text-primary">{log.date}</span>
              {log.logged ? (
                <span className="text-[10px] font-medium bg-success/10 text-success px-2 py-0.5 rounded-full">Logged</span>
              ) : (
                <span className="text-[10px] font-medium bg-danger/10 text-danger px-2 py-0.5 rounded-full">Missed</span>
              )}
            </div>
            {log.logged ? (
              <div>
                <div className="text-lg font-bold font-mono text-text-primary">{log.hours}</div>
                {log.split && <div className="text-[11px] text-text-secondary">{log.split}</div>}
                <div className="flex gap-3 mt-1 text-xs text-text-secondary">
                  {log.mood && <span>{log.mood}</span>}
                  {log.sleep && <span className="flex items-center gap-1"><Clock size={10} /> Sleep: {log.sleep}</span>}
                </div>
                {log.win && <div className="text-[11px] text-text-secondary italic mt-1">&quot;{log.win}&quot;</div>}
              </div>
            ) : (
              <div>
                <div className="text-sm text-danger font-medium">No log submitted</div>
              </div>
            )}
          </div>
        ))}
        {logs.length === 0 && (
          <div className="text-center py-4 text-sm text-text-secondary">No logs in the past week.</div>
        )}
      </div>
    </div>
  );
}

function SubjectHealthCard({ subjects }: { subjects: SubjHealth[] }) {
  const totalHours = subjects.reduce((s, sub) => s + sub.hours, 0) || 1;

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "240ms" }}>
      <h3 className="text-sm font-semibold text-text-primary mb-4">Subject Health</h3>
      <div className="space-y-4">
        {subjects.map((s, i) => (
          <div key={s.name} className="animate-fade-in" style={{ animationDelay: `${300 + i * 80}ms` }}>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
              <span className="text-sm font-semibold text-text-primary">{s.name}</span>
              <span className="ml-auto text-sm font-mono font-semibold text-text-primary">{s.hours.toFixed(1)}h</span>
            </div>
            <div className="h-1.5 bg-border rounded-full overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, s.pct * 2.5)}%`, background: s.color }} />
            </div>
            <span className={`text-xs font-medium mt-1 block ${s.statusColor}`}>{s.status}</span>
          </div>
        ))}
      </div>
      {subjects.length > 0 && (
        <div className="mt-5 pt-4 border-t border-border">
          <span className="text-xs text-text-secondary block mb-2">Actual split</span>
          <div className="flex h-2 rounded-full overflow-hidden">
            {subjects.map((s) => (
              <div key={s.name} style={{ width: `${(s.hours / totalHours) * 100}%`, background: s.color }} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function GuardianTips({ data }: { data: StudentData }) {
  const tips: string[] = [];

  // Generate tips from data
  const lowSubjs = data.subjectHealth.filter((s) => s.status === "Needs attention");
  if (lowSubjs.length > 0) {
    tips.push(`${lowSubjs.map((s) => s.name).join(" and ")} hours are low. A gentle conversation, not a lecture.`);
  }

  if (data.streak >= 7) {
    tips.push(`${data.streak}-day streak is impressive. Acknowledge the consistency.`);
  }

  const loggedDays = data.logs.filter((l) => l.logged).length;
  if (loggedDays >= 5) {
    tips.push("Good logging consistency this week. Positive reinforcement helps.");
  }

  if (data.logs.some((l) => l.win)) {
    const winLog = data.logs.find((l) => l.win);
    tips.push(`Ask about "${winLog!.win}" — they found it worth noting.`);
  }

  if (tips.length === 0) {
    tips.push("Encourage them to log daily — consistency builds habits.");
    tips.push("Ask about what they're studying, not just how much.");
  }

  return (
    <div className="bg-background rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "360ms" }}>
      <div className="flex items-center gap-2 mb-3">
        <Lightbulb size={18} className="text-accent" />
        <h3 className="text-sm font-semibold text-text-primary">Tips for this week</h3>
      </div>
      <ul className="space-y-2 text-sm text-text-primary list-disc list-inside">
        {tips.map((tip, i) => (
          <li key={i}>{tip}</li>
        ))}
      </ul>
      <p className="text-[10px] text-text-secondary italic mt-3">These tips are generated from log data.</p>
    </div>
  );
}

// -- Page --
export default function GuardianPage() {
  const { data, loading, noLink } = useGuardianData();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={24} className="animate-spin text-accent" />
      </div>
    );
  }

  if (noLink || !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="bg-surface rounded-xl border border-border p-8 max-w-md text-center">
          <h2 className="text-lg font-bold text-text-primary mb-2">No student linked</h2>
          <p className="text-sm text-text-secondary">
            You don&apos;t have an active student connection yet. Ask your student to send you an invite from their Settings page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
        <div>
          <h2 className="text-2xl font-bold text-text-primary">{data.studentName}&apos;s Progress</h2>
          <p className="text-sm text-text-secondary mt-0.5">
            {data.examType} {data.daysLeft > 0 ? `— ${data.daysLeft} days remaining` : ""}
          </p>
        </div>
        <div className="flex items-center gap-3 bg-surface border border-border rounded-xl px-4 py-2.5">
          <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-sm font-bold text-white">
            {data.studentName.charAt(0)}
          </div>
          <div>
            <div className="text-sm font-semibold text-text-primary">{data.studentName}</div>
            <div className="flex items-center gap-1.5 text-xs text-text-secondary">
              <span className={`w-2 h-2 rounded-full ${data.lastLogTime ? "bg-success" : "bg-border"}`} />
              {data.lastLogTime ? `Last log: ${data.lastLogTime}` : "No recent logs"}
            </div>
          </div>
        </div>
      </div>

      <StatusBanner status={data.status} studentName={data.studentName} data={data} />
      <WeekCards data={data} />

      <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
        <div className="md:col-span-3">
          <LogFeed logs={data.logs} />
        </div>
        <div className="md:col-span-2">
          <SubjectHealthCard subjects={data.subjectHealth} />
        </div>
      </div>

      <GuardianTips data={data} />

      <footer className="text-center text-xs text-text-secondary py-4">
        This dashboard is read-only. {data.studentName} controls their own logs.
      </footer>
    </div>
  );
}
