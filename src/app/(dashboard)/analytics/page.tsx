"use client";

import { useState, useEffect, useCallback } from "react";
import {
  BarChart3,
  Flame,
  TrendingUp,
  TrendingDown,
  Calendar,
  Brain,
  Moon,
  XCircle,
  CheckCircle,
  Bed,
  Check,
} from "lucide-react";
import { useCounter } from "@/hooks/use-counter";
import { ProgressRing } from "@/components/ui/progress-ring";
import { createClient } from "@/lib/supabase/client";
import type { Subject, DailyLog, LogEntry, Goal, Test } from "@/types/database";

// ---------- Types ----------

interface WeekDay {
  day: string;
  h: number;
  met: boolean;
}

interface SubjectSplit {
  name: string;
  pct: number;
  color: string;
  hours: string;
}

interface SleepDay {
  day: string;
  sleep: number;
  score: number;
}

interface RadarAxis {
  label: string;
  target: number;
  actual: number;
  angle: number;
}

interface AnalyticsData {
  weekData: WeekDay[];
  subjectSplit: SubjectSplit[];
  sleepData: SleepDay[];
  radarAxes: RadarAxis[];
  totalHours: number;
  totalMinutes: number;
  consistencyScore: number;
  currentStreak: number;
  bestStreak: number;
  avgTestScore: number;
  testScoreTrend: number[];
  dailyTarget: number;
  weekDots: boolean[]; // which days of this week have logs
}

// ---------- Date helpers ----------

function getMondayOfWeek(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatDate(d: Date): string {
  return d.toISOString().split("T")[0];
}

const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ---------- useAnalytics hook ----------

function useAnalytics(range: string) {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();

    // 1. Get current user
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    // 2. Compute date range
    const now = new Date();
    let rangeStart: Date;
    if (range === "This Month") {
      rangeStart = new Date(now.getFullYear(), now.getMonth(), 1);
    } else {
      // "This Week" or "All Time" -- week-level for bar chart
      rangeStart = getMondayOfWeek(now);
    }

    const rangeStartStr = formatDate(rangeStart);
    const todayStr = formatDate(now);

    // For "All Time" we still fetch the current week for the bar chart,
    // but we fetch ALL logs for totals.
    const allTimeMode = range === "All Time";

    // 3. Parallel fetches
    const [
      logsRes,
      allLogsRes,
      subjectsRes,
      goalsRes,
      streaksRes,
      testsRes,
    ] = await Promise.all([
      // Logs within range (with entries)
      supabase
        .from("daily_logs")
        .select("*, log_entries(*)")
        .eq("user_id", user.id)
        .gte("log_date", rangeStartStr)
        .lte("log_date", todayStr)
        .order("log_date", { ascending: true }),

      // All logs (for All Time totals, or just reuse range logs)
      allTimeMode
        ? supabase
            .from("daily_logs")
            .select("*, log_entries(*)")
            .eq("user_id", user.id)
            .order("log_date", { ascending: true })
        : Promise.resolve(null),

      // Subjects
      supabase
        .from("subjects")
        .select("*")
        .eq("user_id", user.id)
        .order("sort_order", { ascending: true }),

      // Goals
      supabase
        .from("goals")
        .select("*")
        .eq("user_id", user.id)
        .limit(1)
        .single(),

      // User streaks (view)
      supabase
        .from("user_streaks")
        .select("*")
        .eq("user_id", user.id)
        .limit(1)
        .single(),

      // Tests
      supabase
        .from("tests")
        .select("*")
        .eq("user_id", user.id)
        .order("test_date", { ascending: true }),
    ]);

    const logs = (logsRes.data ?? []) as (DailyLog & { log_entries: LogEntry[] })[];
    const totalLogs = allTimeMode
      ? ((allLogsRes as any)?.data ?? []) as (DailyLog & { log_entries: LogEntry[] })[]
      : logs;
    const subjects = (subjectsRes.data ?? []) as Subject[];
    const goal = goalsRes.data as Goal | null;
    const streakRow = streaksRes.data as { current_streak: number | null; best_streak: number } | null;
    const tests = (testsRes.data ?? []) as Test[];

    const dailyTarget = goal?.daily_hours_target ?? 8;

    // ---------- Build weekData (always from current week for the chart) ----------
    const monday = getMondayOfWeek(now);
    const weekLogs = allTimeMode
      ? logs // In All Time the rangeStart IS this week anyway for the chart fetch
      : logs.filter((l) => {
          const ld = new Date(l.log_date + "T00:00:00");
          return ld >= monday;
        });

    // If range is "This Month", we still need the current week subset for bar chart
    const thisWeekLogs =
      range === "This Month"
        ? logs.filter((l) => {
            const ld = new Date(l.log_date + "T00:00:00");
            return ld >= monday;
          })
        : weekLogs;

    const weekData: WeekDay[] = DAY_LABELS.map((day, i) => {
      const targetDate = new Date(monday);
      targetDate.setDate(monday.getDate() + i);
      const dateStr = formatDate(targetDate);
      const log = thisWeekLogs.find((l) => l.log_date === dateStr);
      const totalH = log
        ? log.log_entries.reduce((sum, e) => sum + (e.hours ?? 0), 0)
        : 0;
      return { day, h: Math.round(totalH * 10) / 10, met: totalH >= dailyTarget };
    });

    // Week dots (which days of this week have at least a log)
    const weekDots = DAY_LABELS.map((_, i) => {
      const targetDate = new Date(monday);
      targetDate.setDate(monday.getDate() + i);
      const dateStr = formatDate(targetDate);
      return thisWeekLogs.some((l) => l.log_date === dateStr);
    });

    // ---------- Total hours ----------
    const allEntries = totalLogs.flatMap((l) => l.log_entries);
    const totalHoursRaw = allEntries.reduce((sum, e) => sum + (e.hours ?? 0), 0);
    const totalHours = Math.floor(totalHoursRaw);
    const totalMinutes = Math.round((totalHoursRaw - totalHours) * 60);

    // ---------- Subject split ----------
    const subjectMap = new Map<string, Subject>();
    subjects.forEach((s) => subjectMap.set(s.id, s));

    const hoursBySubject = new Map<string, number>();
    for (const entry of allEntries) {
      const curr = hoursBySubject.get(entry.subject_id) ?? 0;
      hoursBySubject.set(entry.subject_id, curr + (entry.hours ?? 0));
    }

    const subjectSplit: SubjectSplit[] = [];
    const hoursBySubjectEntries = Array.from(hoursBySubject.entries());
    const totalSubjectHours = hoursBySubjectEntries.reduce((a, [, b]) => a + b, 0) || 1;
    hoursBySubjectEntries.forEach(([subjectId, hours]) => {
      const subject = subjectMap.get(subjectId);
      if (!subject) return;
      const pct = Math.round((hours / totalSubjectHours) * 100);
      subjectSplit.push({
        name: subject.name,
        pct,
        color: subject.color,
        hours: `${Math.round(hours)}h`,
      });
    });
    // Sort descending by pct
    subjectSplit.sort((a, b) => b.pct - a.pct);

    // ---------- Radar axes ----------
    // Distribute angles evenly across subjects
    const radarAxes: RadarAxis[] = subjects.map((s, i) => {
      const angle = -90 + (360 / Math.max(subjects.length, 1)) * i;
      const subjectHours = hoursBySubject.get(s.id) ?? 0;
      const daysInRange = totalLogs.length || 1;
      const avgDaily = subjectHours / daysInRange;
      const targetDaily = s.target_hours_daily || 1;
      return {
        label: s.name,
        target: Math.min(1, targetDaily / (dailyTarget / subjects.length || 1)),
        actual: Math.min(1, avgDaily / targetDaily),
        angle,
      };
    });

    // ---------- Consistency score ----------
    // % of days where total hours >= daily target
    const daysWithTarget = totalLogs.filter((l) => {
      const dayTotal = l.log_entries.reduce((sum, e) => sum + (e.hours ?? 0), 0);
      return dayTotal >= dailyTarget;
    }).length;
    const totalDays = totalLogs.length || 1;
    const consistencyScore = Math.round((daysWithTarget / totalDays) * 100);

    // ---------- Streaks ----------
    const currentStreak = streakRow?.current_streak ?? 0;
    const bestStreak = streakRow?.best_streak ?? 0;

    // ---------- Avg test score ----------
    const scoredTests = tests.filter((t) => t.score !== null && t.total_marks > 0);
    const avgTestScore =
      scoredTests.length > 0
        ? Math.round(
            scoredTests.reduce((sum, t) => sum + ((t.score ?? 0) / t.total_marks) * 100, 0) /
              scoredTests.length
          )
        : 0;

    // Trend: last 5 test scores as percentages
    const recentTests = scoredTests.slice(-5);
    const testScoreTrend =
      recentTests.length > 0
        ? recentTests.map((t) => Math.round(((t.score ?? 0) / t.total_marks) * 100))
        : [0];

    // ---------- Sleep & performance data ----------
    // Use logs from the current week (same as bar chart)
    const sleepData: SleepDay[] = DAY_LABELS.map((day, i) => {
      const targetDate = new Date(monday);
      targetDate.setDate(monday.getDate() + i);
      const dateStr = formatDate(targetDate);
      const log = thisWeekLogs.find((l) => l.log_date === dateStr);
      const sleep = log?.sleep_hours ?? 0;

      // Find tests on this date and average their score
      const dayTests = scoredTests.filter((t) => t.test_date === dateStr);
      const score =
        dayTests.length > 0
          ? Math.round(
              dayTests.reduce((sum, t) => sum + ((t.score ?? 0) / t.total_marks) * 100, 0) /
                dayTests.length
            )
          : 0;

      return { day, sleep, score };
    });

    setData({
      weekData,
      subjectSplit,
      sleepData,
      radarAxes,
      totalHours,
      totalMinutes,
      consistencyScore,
      currentStreak,
      bestStreak,
      avgTestScore,
      testScoreTrend,
      dailyTarget,
      weekDots,
    });
    setLoading(false);
  }, [range]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return { data, loading };
}

// ---------- Mock data (kept for Phase 2 / tables not yet built) ----------

const RANGES = ["This Week", "This Month", "All Time"] as const;

const INSIGHTS = [
  { level: "warning" as const, icon: BarChart3, text: "Math hours dropped 40% -- you studied 4h vs 7h last week", cat: "Subject Balance" },
  { level: "danger" as const, icon: XCircle, text: "No revision logged in the last 5 days", cat: "Revision" },
  { level: "warning" as const, icon: Moon, text: "Sleep average: 5.8h -- below your 7h target", cat: "Wellness" },
  { level: "success" as const, icon: CheckCircle, text: "Physics consistency score improved to 85 -- great work", cat: "Consistency" },
];

const MILESTONES = [
  { label: "Kinematics", status: "done" as const },
  { label: "Laws of Motion", status: "done" as const },
  { label: "Work, Energy & Power", status: "current" as const },
  { label: "Rotational Motion", status: "upcoming" as const },
  { label: "Gravitation", status: "upcoming" as const },
];

// ---------- Components ----------

function RangePills({ active, onChange }: { active: string; onChange: (r: string) => void }) {
  return (
    <div className="flex gap-2">
      {RANGES.map((r) => (
        <button
          key={r}
          onClick={() => onChange(r)}
          className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
            active === r
              ? "bg-accent text-white"
              : "bg-background text-text-secondary hover:bg-border/50"
          }`}
        >
          {r}
        </button>
      ))}
    </div>
  );
}

function Sparkline({ data, color, width = 120, height = 32 }: { data: number[]; color: string; width?: number; height?: number }) {
  if (data.length === 0) return null;
  if (data.length === 1) {
    return (
      <svg width={width} height={height} className="my-2">
        <circle cx={width / 2} cy={height / 2} r={3} fill={color} />
      </svg>
    );
  }

  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const pts = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - ((v - min) / range) * (height - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg width={width} height={height} className="my-2">
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {data.map((v, i) => {
        const x = (i / (data.length - 1)) * width;
        const y = height - ((v - min) / range) * (height - 4) - 2;
        return <circle key={i} cx={x} cy={y} r={i === data.length - 1 ? 3 : 2} fill={color} />;
      })}
    </svg>
  );
}

// ---------- Loading skeleton ----------

function SkeletonBlock({ className }: { className?: string }) {
  return <div className={`bg-border/40 rounded-xl animate-pulse ${className ?? ""}`} />;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-5">
      {/* Overview stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <SkeletonBlock className="h-36" />
        <SkeletonBlock className="h-36" />
        <SkeletonBlock className="h-36" />
        <SkeletonBlock className="h-36" />
      </div>

      {/* Chart + Donut */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
        <SkeletonBlock className="md:col-span-3 h-72" />
        <SkeletonBlock className="md:col-span-2 h-72" />
      </div>

      {/* Radar + Insights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <SkeletonBlock className="h-72" />
        <SkeletonBlock className="h-72" />
      </div>

      {/* Sleep + Milestone */}
      <SkeletonBlock className="h-64" />
      <SkeletonBlock className="h-36" />
    </div>
  );
}

// ---------- Data-driven components ----------

function OverviewStats({ data }: { data: AnalyticsData }) {
  const hours = useCounter(data.totalHours, 900, 200);
  const mins = useCounter(data.totalMinutes, 900, 200);
  const consistency = useCounter(data.consistencyScore, 900, 300);
  const streak = useCounter(data.currentStreak, 700, 400);
  const avg = useCounter(data.avgTestScore, 700, 500);

  // Calculate a simple target for display context
  const targetHoursDisplay = Math.round(data.dailyTarget * 7);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in">
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">Hours Studied</span>
        <div className="text-3xl font-bold font-mono text-text-primary mt-2">{hours}h {mins}m</div>
        <div className="text-xs text-text-secondary mt-1">vs {targetHoursDisplay}h weekly target</div>
      </div>

      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "50ms" }}>
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">Consistency Score</span>
        <div className="flex justify-center mt-3">
          <ProgressRing percent={data.consistencyScore} size={96} stroke={7}>
            <span className="text-2xl font-bold font-mono text-accent">{consistency}</span>
          </ProgressRing>
        </div>
        <div className="text-xs text-text-secondary mt-2 text-center">% days target met</div>
      </div>

      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "100ms" }}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">Current Streak</span>
          <Flame size={16} className="text-warning" />
        </div>
        <div className="flex items-baseline gap-1.5">
          <span className="text-3xl font-bold font-mono text-text-primary">{streak}</span>
          <span className="text-sm text-text-secondary">days</span>
        </div>
        <div className="text-xs text-text-secondary mt-1">Best: {data.bestStreak} days</div>
        <div className="flex items-center gap-1.5 mt-3">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <span
              key={i}
              className={`w-2.5 h-2.5 rounded-full ${data.weekDots[i] ? "bg-accent" : "bg-border"}`}
              title={d}
            />
          ))}
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "150ms" }}>
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wide">Avg Test Score</span>
        <div className="text-3xl font-bold font-mono text-text-primary mt-2">{avg}%</div>
        <Sparkline data={data.testScoreTrend} color="#0369A1" />
        {data.testScoreTrend.length >= 2 && (
          <span className={`inline-flex items-center gap-1 text-xs ${
            data.testScoreTrend[data.testScoreTrend.length - 1] >= data.testScoreTrend[0]
              ? "text-success"
              : "text-danger"
          }`}>
            {data.testScoreTrend[data.testScoreTrend.length - 1] >= data.testScoreTrend[0] ? (
              <TrendingUp size={12} />
            ) : (
              <TrendingDown size={12} />
            )}
            {Math.abs(data.testScoreTrend[data.testScoreTrend.length - 1] - data.testScoreTrend[0])}% overall trend
          </span>
        )}
      </div>
    </div>
  );
}

function StudyChart({ weekData, dailyTarget }: { weekData: WeekDay[]; dailyTarget: number }) {
  const max = Math.max(12, dailyTarget + 4, ...weekData.map((d) => d.h));
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 200);
    return () => clearTimeout(t);
  }, []);

  // Today's index (0=Mon ... 6=Sun)
  const now = new Date();
  const todayDow = now.getDay();
  const todayIdx = todayDow === 0 ? 6 : todayDow - 1;

  const avg = weekData.length > 0
    ? (weekData.reduce((s, d) => s + d.h, 0) / weekData.length).toFixed(1)
    : "0";

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "200ms" }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-text-primary">Daily Study Hours</h3>
        <Calendar size={16} className="text-text-secondary" />
      </div>
      <div className="relative h-48">
        {/* Target line */}
        <div
          className="absolute left-0 right-0 border-t border-dashed border-warning/50"
          style={{ bottom: `${(dailyTarget / max) * 100}%` }}
        >
          <span className="absolute -top-3 left-0 text-[10px] font-mono text-warning">Target {dailyTarget}h</span>
        </div>
        {/* Bars */}
        <div className="flex items-end justify-between h-full gap-2">
          {weekData.map((d, i) => {
            const heightPct = mounted ? (d.h / max) * 100 : 0;
            const isToday = i === todayIdx;
            return (
              <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
                <div className="w-full h-full flex items-end justify-center">
                  <div
                    className={`w-full max-w-[36px] rounded-t-md transition-all duration-500 ${
                      d.met ? "bg-accent" : "bg-accent/30"
                    } ${isToday ? "ring-2 ring-accent/30 ring-offset-1" : ""}`}
                    style={{ height: `${heightPct}%`, transitionDelay: `${300 + i * 40}ms` }}
                  >
                    {d.h > 0 && (
                      <span className="block text-center text-[9px] font-mono text-white mt-1">{d.h}h</span>
                    )}
                  </div>
                </div>
                <span className={`text-[10px] ${isToday ? "text-accent font-bold" : "text-text-secondary"}`}>
                  {d.day}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-3 text-xs text-text-secondary">
        Average: <strong className="font-mono">{avg}h/day</strong>
      </div>
    </div>
  );
}

function DonutChart({ subjectSplit, totalHours }: { subjectSplit: SubjectSplit[]; totalHours: number }) {
  const size = 160;
  const cx = 80;
  const cy = 80;
  const r = 58;
  const stroke = 22;
  const circ = 2 * Math.PI * r;

  let offset = 0;

  // Handle empty state
  if (subjectSplit.length === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "250ms" }}>
        <h3 className="text-sm font-semibold text-text-primary mb-4">Subject Split</h3>
        <div className="flex flex-col items-center justify-center py-8 text-text-secondary text-sm">
          <span>No study data yet</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "250ms" }}>
      <h3 className="text-sm font-semibold text-text-primary mb-4">Subject Split</h3>
      <div className="flex justify-center">
        <div className="relative">
          <svg width={size} height={size} className="-rotate-90">
            {subjectSplit.map((s) => {
              const dash = (s.pct / 100) * circ;
              const gap = circ - dash;
              const o = offset;
              offset += dash;
              return (
                <circle
                  key={s.name}
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={stroke}
                  strokeDasharray={`${dash} ${gap}`}
                  strokeDashoffset={-o}
                  style={{ transition: "stroke-dasharray 800ms cubic-bezier(0.16,1,0.3,1)" }}
                />
              );
            })}
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xl font-bold font-mono text-text-primary">{totalHours}h</span>
          </div>
        </div>
      </div>
      <div className="mt-4 space-y-1.5">
        {subjectSplit.map((s) => (
          <div key={s.name} className="flex items-center gap-2 text-xs text-text-secondary">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
            {s.name}: <strong className="font-mono">{s.hours}</strong> ({s.pct}%)
          </div>
        ))}
      </div>
    </div>
  );
}

function RadarChart({ axes }: { axes: RadarAxis[] }) {
  const size = 200;
  const cx = 100;
  const cy = 100;
  const maxR = 70;

  // Need at least 3 axes for a polygon
  if (axes.length < 3) {
    return (
      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "300ms" }}>
        <h3 className="text-sm font-semibold text-text-primary mb-4">Subject Radar</h3>
        <div className="flex items-center justify-center py-12 text-text-secondary text-sm">
          Add at least 3 subjects to see the radar chart
        </div>
      </div>
    );
  }

  const toXY = (angle: number, ratio: number): [number, number] => {
    const rad = (angle * Math.PI) / 180;
    return [cx + Math.cos(rad) * maxR * ratio, cy + Math.sin(rad) * maxR * ratio];
  };

  const targetPts = axes.map((a) => toXY(a.angle, a.target).join(",")).join(" ");
  const actualPts = axes.map((a) => toXY(a.angle, a.actual).join(",")).join(" ");

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "300ms" }}>
      <h3 className="text-sm font-semibold text-text-primary mb-4">Subject Radar</h3>
      <div className="flex justify-center">
        <svg width={size} height={size}>
          {/* Grid rings */}
          {[0.25, 0.5, 0.75, 1].map((ring) => (
            <polygon
              key={ring}
              points={axes.map((a) => toXY(a.angle, ring).join(",")).join(" ")}
              fill="none"
              stroke="var(--border)"
              strokeWidth="1"
              opacity="0.6"
            />
          ))}
          {/* Axes */}
          {axes.map((a) => {
            const [x, y] = toXY(a.angle, 1.15);
            const [ax, ay] = toXY(a.angle, 1);
            return (
              <g key={a.label}>
                <line x1={cx} y1={cy} x2={ax} y2={ay} stroke="var(--border)" strokeWidth="1" />
                <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fill="var(--text-secondary)" fontSize="11" fontWeight="600">
                  {a.label}
                </text>
              </g>
            );
          })}
          {/* Target */}
          <polygon points={targetPts} fill="none" stroke="var(--border)" strokeWidth="1.5" strokeDasharray="4 3" />
          {/* Actual */}
          <polygon points={actualPts} fill="rgba(3,105,161,0.12)" stroke="#0369A1" strokeWidth="2" />
          {axes.map((a) => {
            const [x, y] = toXY(a.angle, a.actual);
            return <circle key={a.label} cx={x} cy={y} r={4} fill="#0369A1" />;
          })}
        </svg>
      </div>
      <div className="flex justify-center gap-6 mt-3 text-xs text-text-secondary">
        <span className="flex items-center gap-1.5">
          <span className="w-5 h-0 border-t-2 border-dashed border-border" /> Target
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-5 h-0 border-t-2 border-accent" /> Actual
        </span>
      </div>
    </div>
  );
}

function AIInsights() {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "350ms" }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-text-primary">Insights</h3>
        <span className="inline-flex items-center gap-1 text-[10px] font-medium bg-accent/10 text-accent px-2 py-0.5 rounded-full">
          <Brain size={11} /> AI
        </span>
      </div>
      <div className="space-y-2">
        {INSIGHTS.map((ins, i) => {
          const Icon = ins.icon;
          const borderColor = ins.level === "danger" ? "border-l-danger" : ins.level === "success" ? "border-l-success" : "border-l-warning";
          const iconColor = ins.level === "danger" ? "text-danger" : ins.level === "success" ? "text-success" : "text-warning";
          return (
            <div
              key={i}
              className={`flex items-start gap-3 p-3 rounded-lg bg-background border-l-4 ${borderColor} animate-fade-in`}
              style={{ animationDelay: `${400 + i * 80}ms` }}
            >
              <Icon size={16} className={`${iconColor} mt-0.5 shrink-0`} />
              <span className="text-sm text-text-primary flex-1">{ins.text}</span>
              <span className="text-[10px] text-text-secondary whitespace-nowrap">{ins.cat}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function SleepPerf({ sleepData }: { sleepData: SleepDay[] }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 300);
    return () => clearTimeout(t);
  }, []);

  const w = 600;
  const h = 200;
  const padL = 40;
  const padR = 40;
  const padT = 16;
  const padB = 32;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxSleep = 10;
  const maxScore = 100;
  const barW = (innerW / sleepData.length) * 0.5;

  // Only compute line points if there are days with scores
  const hasScores = sleepData.some((d) => d.score > 0);
  const linePts = hasScores
    ? sleepData
        .map((d, i) => {
          const x = padL + (i / (sleepData.length - 1)) * innerW;
          const y = padT + innerH - (d.score / maxScore) * innerH;
          return `${x},${y}`;
        })
        .join(" ")
    : "";

  // Compute average sleep for the insight text
  const daysWithSleep = sleepData.filter((d) => d.sleep > 0);
  const avgSleep =
    daysWithSleep.length > 0
      ? (daysWithSleep.reduce((s, d) => s + d.sleep, 0) / daysWithSleep.length).toFixed(1)
      : "0";

  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "400ms" }}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-text-primary">Sleep & Performance</h3>
        <Bed size={16} className="text-text-secondary" />
      </div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full min-w-[400px]">
          {/* Y-axis labels */}
          <text x={padL - 8} y={padT + 4} textAnchor="end" fontSize="10" fill="var(--text-secondary)" fontFamily="monospace">10h</text>
          <text x={padL - 8} y={padT + innerH} textAnchor="end" fontSize="10" fill="var(--text-secondary)" fontFamily="monospace">0h</text>
          <text x={w - padR + 8} y={padT + 4} textAnchor="start" fontSize="10" fill="var(--accent)" fontFamily="monospace">100%</text>
          <text x={w - padR + 8} y={padT + innerH} textAnchor="start" fontSize="10" fill="var(--accent)" fontFamily="monospace">0%</text>
          {/* Bars (sleep) */}
          {sleepData.map((d, i) => {
            const x = padL + (i / (sleepData.length - 1)) * innerW - barW / 2;
            const barH = mounted ? (d.sleep / maxSleep) * innerH : 0;
            const y = padT + innerH - barH;
            return (
              <g key={i}>
                <rect x={x} y={y} width={barW} height={barH} rx={4} fill="#BAE6FD" opacity="0.7"
                  style={{ transition: `height 600ms ${300 + i * 40}ms cubic-bezier(0.16,1,0.3,1), y 600ms ${300 + i * 40}ms cubic-bezier(0.16,1,0.3,1)` }}
                />
                <text x={x + barW / 2} y={padT + innerH + 18} textAnchor="middle" fontSize="11" fill="var(--text-secondary)">
                  {d.day}
                </text>
              </g>
            );
          })}
          {/* Line (score) -- only render if we have test scores */}
          {hasScores && (
            <>
              <polyline points={linePts} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                opacity={mounted ? 1 : 0} style={{ transition: "opacity 600ms 500ms" }}
              />
              {sleepData.map((d, i) => {
                const x = padL + (i / (sleepData.length - 1)) * innerW;
                const y = padT + innerH - (d.score / maxScore) * innerH;
                return (
                  <circle key={i} cx={x} cy={y} r={4} fill="var(--accent)" stroke="white" strokeWidth="2"
                    opacity={mounted ? 1 : 0} style={{ transition: `opacity 400ms ${600 + i * 60}ms` }}
                  />
                );
              })}
            </>
          )}
        </svg>
      </div>
      <div className="flex gap-6 mt-3 text-xs text-text-secondary">
        <span className="flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-[#BAE6FD] opacity-70" /> Sleep hours
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-4 h-0.5 bg-accent rounded-full" /> Test score %
        </span>
      </div>
      <p className="text-xs text-text-secondary italic mt-3">
        Average sleep this week: <strong className="font-mono">{avgSleep}h</strong>
      </p>
    </div>
  );
}

function MilestoneTrack() {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "450ms" }}>
      <h3 className="text-sm font-semibold text-text-primary mb-5">Milestone Progress</h3>
      <div className="relative flex items-start gap-0">
        {/* Line */}
        <div className="absolute top-3 left-3 right-3 h-0.5 bg-border" />
        {/* Nodes */}
        <div className="flex justify-between w-full relative">
          {MILESTONES.map((m, i) => (
            <div key={i} className="flex flex-col items-center gap-2 animate-fade-in" style={{ animationDelay: `${500 + i * 80}ms` }}>
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center z-10 ${
                  m.status === "done"
                    ? "bg-success"
                    : m.status === "current"
                    ? "bg-accent ring-4 ring-accent/20"
                    : "bg-border"
                }`}
              >
                {m.status === "done" && <Check size={12} className="text-white" />}
                {m.status === "current" && <div className="w-2 h-2 bg-white rounded-full" />}
              </div>
              <span className={`text-[10px] text-center max-w-[80px] ${
                m.status === "current" ? "text-accent font-semibold" : "text-text-secondary"
              }`}>
                {m.label}
              </span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-6 text-xs text-text-secondary">
        You&apos;re <strong className="font-mono">23%</strong> through your Phase 1 syllabus
      </div>
      <div className="h-1.5 bg-border rounded-full overflow-hidden mt-2">
        <div className="h-full bg-accent rounded-full transition-all duration-700" style={{ width: "23%" }} />
      </div>
    </div>
  );
}

// ---------- Page ----------

export default function AnalyticsPage() {
  const [range, setRange] = useState("This Week");
  const { data, loading } = useAnalytics(range);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-2xl font-bold text-text-primary">Analytics</h2>
        <RangePills active={range} onChange={setRange} />
      </div>

      {loading || !data ? (
        <LoadingSkeleton />
      ) : (
        <>
          <OverviewStats data={data} />

          <div className="grid grid-cols-1 md:grid-cols-5 gap-5">
            <div className="md:col-span-3">
              <StudyChart weekData={data.weekData} dailyTarget={data.dailyTarget} />
            </div>
            <div className="md:col-span-2 space-y-5">
              <DonutChart subjectSplit={data.subjectSplit} totalHours={data.totalHours} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <RadarChart axes={data.radarAxes} />
            <AIInsights />
          </div>

          <SleepPerf sleepData={data.sleepData} />
          <MilestoneTrack />
        </>
      )}
    </div>
  );
}
