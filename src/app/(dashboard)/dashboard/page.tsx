"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  Flame,
  ClipboardCheck,
  TrendingUp,
  TrendingDown,
  Calendar,
  AlertTriangle,
  XCircle,
  Moon,
  Bell,
  PencilLine,
  MessageCircleQuestion,
} from "lucide-react";
import Link from "next/link";
import { ProgressRing } from "@/components/ui/progress-ring";
import { createClient } from "@/lib/supabase/client";
import type { Goal, Subject } from "@/types/database";

const MAX_HOURS = 12;

interface DashData {
  name: string;
  examType: string;
  examDate: string;
  daysLeft: number;
  dailyTarget: number;
  todayHours: number;
  todayLogged: boolean;
  streak: number;
  bestStreak: number;
  weekDays: { day: string; hours: number; met: boolean; isToday: boolean }[];
  weekTotal: number;
  weekTarget: number;
  subjects: { name: string; hours: number; color: string }[];
  lastTestScore: number | null;
  lastTestTitle: string | null;
  alerts: { text: string; level: "warning" | "danger"; icon: typeof AlertTriangle }[];
}

function useDashboard() {
  const [data, setData] = useState<DashData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const today = new Date().toISOString().split("T")[0];
      const dayOfWeek = new Date().getDay(); // 0=Sun, 1=Mon...
      const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      const monday = new Date();
      monday.setDate(monday.getDate() - mondayOffset);
      const mondayStr = monday.toISOString().split("T")[0];

      const [profileRes, goalRes, subjectsRes, weekLogsRes, streakRes, testRes] = await Promise.all([
        supabase.from("profiles").select("full_name").eq("id", user.id).single(),
        supabase.from("goals").select("*").eq("user_id", user.id).limit(1).single(),
        supabase.from("subjects").select("*").eq("user_id", user.id).order("sort_order"),
        supabase.from("daily_logs").select("log_date, log_entries(hours, subject_id)").eq("user_id", user.id).gte("log_date", mondayStr).lte("log_date", today),
        supabase.from("user_streaks").select("current_streak, best_streak").eq("user_id", user.id).limit(1).single(),
        supabase.from("tests").select("score, total_marks, title").eq("user_id", user.id).order("test_date", { ascending: false }).limit(1).single(),
      ]);

      const profile = profileRes.data;
      const goal: Goal | null = goalRes.data;
      const userSubjects: Subject[] = subjectsRes.data || [];
      const weekLogs = weekLogsRes.data || [];

      const dailyTarget = goal?.daily_hours_target || 8;
      const examDate = goal?.exam_date || "";
      const daysLeft = examDate
        ? Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000))
        : 0;

      // Build week chart data
      const dayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      const weekDays = dayNames.map((day, i) => {
        const d = new Date(monday);
        d.setDate(d.getDate() + i);
        const dateStr = d.toISOString().split("T")[0];
        const log = weekLogs.find((l) => l.log_date === dateStr);
        const entries = (log?.log_entries || []) as Array<{ hours: number; subject_id: string }>;
        const hours = entries.reduce((sum, e) => sum + (e.hours || 0), 0);
        return {
          day,
          hours,
          met: hours >= dailyTarget,
          isToday: dateStr === today,
        };
      });

      // Subject hours for the week
      const subjHoursMap = new Map<string, number>();
      weekLogs.forEach((log) => {
        const entries = (log.log_entries || []) as Array<{ hours: number; subject_id: string }>;
        entries.forEach((e) => {
          subjHoursMap.set(e.subject_id, (subjHoursMap.get(e.subject_id) || 0) + (e.hours || 0));
        });
      });

      const subjectStats = userSubjects.map((s) => ({
        name: s.name,
        hours: subjHoursMap.get(s.id) || 0,
        color: s.color,
      }));

      const weekTotal = weekDays.reduce((s, d) => s + d.hours, 0);
      const todayData = weekDays.find((d) => d.isToday);

      // Build drift alerts
      const alerts: DashData["alerts"] = [];

      // Check for subjects with low hours
      const avgSubjHours = subjectStats.length > 0
        ? weekTotal / subjectStats.length
        : 0;
      subjectStats.forEach((s) => {
        if (avgSubjHours > 0 && s.hours < avgSubjHours * 0.5) {
          alerts.push({
            text: `${s.name} hours are significantly below average this week`,
            level: "warning",
            icon: AlertTriangle,
          });
        }
      });

      // Check streak
      if ((streakRes.data?.current_streak || 0) === 0) {
        alerts.push({
          text: "No active streak — log today to start one",
          level: "danger",
          icon: XCircle,
        });
      }

      // Check sleep from today's log
      const todayLog = weekLogs.find((l) => l.log_date === today);
      if (!todayLog) {
        alerts.push({
          text: "You haven't logged today yet",
          level: "warning",
          icon: Moon,
        });
      }

      const lastTest = testRes.data;
      const lastTestScore = lastTest?.score && lastTest?.total_marks
        ? Math.round((lastTest.score / lastTest.total_marks) * 100)
        : null;

      if (cancelled) return;

      setData({
        name: profile?.full_name?.split(" ")[0] || "Student",
        examType: goal?.exam_type?.toUpperCase() || "Exam",
        examDate,
        daysLeft,
        dailyTarget,
        todayHours: todayData?.hours || 0,
        todayLogged: !!todayLog,
        streak: streakRes.data?.current_streak || 0,
        bestStreak: streakRes.data?.best_streak || 0,
        weekDays,
        weekTotal,
        weekTarget: dailyTarget * 7,
        subjects: subjectStats,
        lastTestScore,
        lastTestTitle: lastTest?.title || null,
        alerts,
      });

      setLoading(false);
    }

    load();
    return () => { cancelled = true; };
  }, []);

  return { data, loading };
}

// -- Components --

function HeroBar({ data }: { data: DashData }) {
  const progressPct = data.daysLeft > 0
    ? Math.min(100, Math.round(((new Date().getTime() - new Date(data.examDate).getTime() + data.daysLeft * 86400000) / (data.daysLeft * 86400000 + (new Date().getTime() - new Date(data.examDate).getTime() + data.daysLeft * 86400000))) * 100))
    : 0;

  return (
    <div className="bg-surface rounded-xl border border-border p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-text-primary">Hey {data.name}</h1>
        <p className="text-sm text-text-secondary mt-0.5">
          {data.streak > 0
            ? `Day ${data.streak} of your ${data.examType} journey. Keep pushing.`
            : `Start logging to begin your ${data.examType} journey.`}
        </p>
      </div>
      {data.daysLeft > 0 && (
        <div className="text-right">
          <div className="flex items-baseline gap-1.5 justify-end">
            <span className="text-2xl font-bold font-mono text-accent">{data.daysLeft}</span>
            <span className="text-sm text-text-secondary">days to {data.examType}</span>
          </div>
        </div>
      )}
    </div>
  );
}

function StatStudy({ data }: { data: DashData }) {
  const h = Math.floor(data.todayHours);
  const m = Math.round((data.todayHours - h) * 60);
  const pct = Math.min(100, Math.round((data.todayHours / data.dailyTarget) * 100));

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "50ms" }}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">
          Today&apos;s Study
        </span>
        <BookOpen size={16} className="text-text-secondary" />
      </div>
      <div className="flex items-center justify-between">
        <div>
          <div className="text-3xl font-bold font-mono text-text-primary">
            {h}h {m}m
          </div>
          <div className="text-xs text-text-secondary mt-1">Target: {data.dailyTarget}h</div>
        </div>
        <ProgressRing percent={pct} size={72} stroke={5}>
          <span className="text-xs font-mono text-accent font-medium">{pct}%</span>
        </ProgressRing>
      </div>
    </div>
  );
}

function StatStreak({ data }: { data: DashData }) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "100ms" }}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">
          Current Streak
        </span>
        <Flame size={16} className="text-warning" />
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-3xl font-bold font-mono text-text-primary">{data.streak}</span>
        <span className="text-sm text-text-secondary">days</span>
      </div>
      <div className="text-xs text-text-secondary mt-1">Best: {data.bestStreak} days</div>
      <div className="flex items-center gap-1.5 mt-3">
        {data.weekDays.map((d, i) => (
          <span
            key={i}
            className={`w-2.5 h-2.5 rounded-full ${
              d.hours > 0 ? "bg-accent" : d.isToday ? "ring-2 ring-accent/30 bg-white" : "bg-border"
            }`}
          />
        ))}
        <span className="text-[10px] text-text-secondary ml-1">This week</span>
      </div>
    </div>
  );
}

function StatScore({ data }: { data: DashData }) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "150ms" }}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">
          Last Test Score
        </span>
        <ClipboardCheck size={16} className="text-text-secondary" />
      </div>
      {data.lastTestScore !== null ? (
        <>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold font-mono text-text-primary">{data.lastTestScore}%</span>
          </div>
          <div className="text-xs text-text-secondary mt-1">
            {data.lastTestTitle}
          </div>
        </>
      ) : (
        <>
          <div className="text-xl font-bold text-text-secondary">—</div>
          <div className="text-xs text-text-secondary mt-1">No tests taken yet</div>
        </>
      )}
    </div>
  );
}

function WeekChart({ data }: { data: DashData }) {
  const wH = Math.floor(data.weekTotal);
  const wM = Math.round((data.weekTotal - wH) * 60);

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "200ms" }}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">
          This Week
        </span>
        <Calendar size={16} className="text-text-secondary" />
      </div>
      <div className="relative h-40">
        <div
          className="absolute left-0 right-0 border-t border-dashed border-warning/50"
          style={{ bottom: `${(data.dailyTarget / MAX_HOURS) * 100}%` }}
        >
          <span className="absolute -top-3 -left-0.5 text-[10px] font-mono text-warning">
            {data.dailyTarget}h
          </span>
        </div>
        <div className="flex items-end justify-between h-full gap-2">
          {data.weekDays.map((d, i) => {
            const heightPct = Math.min(100, (d.hours / MAX_HOURS) * 100);
            return (
              <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full h-full flex items-end justify-center">
                  <div
                    className={`w-full max-w-[32px] rounded-t-md transition-all duration-500 ${
                      d.met ? "bg-accent" : "bg-accent/30"
                    } ${d.isToday ? "ring-2 ring-accent/30 ring-offset-1" : ""}`}
                    style={{
                      height: d.hours > 0 ? `${heightPct}%` : "2px",
                      transitionDelay: `${300 + i * 40}ms`,
                    }}
                  />
                </div>
                <span
                  className={`text-[10px] ${
                    d.isToday ? "text-accent font-bold" : "text-text-secondary"
                  }`}
                >
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <span className="text-xs text-text-secondary">
          Total: <strong className="font-mono">{wH}h {wM > 0 ? `${wM}m` : ""}</strong> / {data.weekTarget}h target
        </span>
        <div className="flex flex-wrap gap-3">
          {data.subjects.map((s) => {
            const sh = Math.floor(s.hours);
            const sm = Math.round((s.hours - sh) * 60);
            return (
              <span key={s.name} className="flex items-center gap-1.5 text-xs text-text-secondary">
                <span className="w-2 h-2 rounded-full" style={{ background: s.color }} />
                {s.name}: <strong className="font-mono">{sh}h{sm > 0 ? ` ${sm}m` : ""}</strong>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function DriftAlerts({ data }: { data: DashData }) {
  if (data.alerts.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "250ms" }}>
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">
            Drift Alerts
          </span>
          <Bell size={16} className="text-text-secondary" />
        </div>
        <div className="text-center py-6">
          <p className="text-sm text-success font-medium">All clear! No alerts.</p>
          <p className="text-xs text-text-secondary mt-1">Keep it up.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "250ms" }}>
      <div className="flex items-center justify-between mb-4">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">
          Drift Alerts
        </span>
        <Bell size={16} className="text-text-secondary" />
      </div>
      <div className="space-y-2">
        {data.alerts.map((a, i) => {
          const Icon = a.icon;
          const borderColor =
            a.level === "danger" ? "border-l-danger" : "border-l-warning";
          const iconColor =
            a.level === "danger" ? "text-danger" : "text-warning";
          return (
            <div
              key={i}
              className={`flex items-center gap-3 p-3 rounded-lg bg-background border-l-4 ${borderColor}`}
            >
              <Icon size={16} className={iconColor} />
              <span className="text-sm text-text-primary">{a.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function QuickActions() {
  return (
    <div className="bg-surface rounded-xl border border-border p-4 flex flex-wrap gap-3 animate-fade-in" style={{ animationDelay: "300ms" }}>
      <Link
        href="/log"
        className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors"
      >
        <PencilLine size={16} /> Log Today
      </Link>
      <Link
        href="/tests"
        className="flex items-center gap-2 px-5 py-2.5 border border-accent text-accent rounded-lg text-sm font-medium hover:bg-accent/5 transition-colors"
      >
        <ClipboardCheck size={16} /> Take Test
      </Link>
      <Link
        href="/doubts"
        className="flex items-center gap-2 px-5 py-2.5 border border-accent text-accent rounded-lg text-sm font-medium hover:bg-accent/5 transition-colors"
      >
        <MessageCircleQuestion size={16} /> Log a Doubt
      </Link>
      <Link
        href="/analytics"
        className="flex items-center gap-2 px-5 py-2.5 border border-accent text-accent rounded-lg text-sm font-medium hover:bg-accent/5 transition-colors"
      >
        <BookOpen size={16} /> Analytics
      </Link>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="bg-surface rounded-xl border border-border p-6 h-24" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-surface rounded-xl border border-border p-5 h-36" />
        ))}
      </div>
      <div className="bg-surface rounded-xl border border-border p-5 h-64" />
    </div>
  );
}

// -- Page --
export default function DashboardPage() {
  const { data, loading } = useDashboard();

  if (loading || !data) return <LoadingSkeleton />;

  return (
    <div className="space-y-5">
      <HeroBar data={data} />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <StatStudy data={data} />
        <StatStreak data={data} />
        <StatScore data={data} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
        <div className="md:col-span-3">
          <WeekChart data={data} />
        </div>
        <div className="md:col-span-2">
          <DriftAlerts data={data} />
        </div>
      </div>
      <QuickActions />
    </div>
  );
}
