"use client";

import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import {
  Minus,
  Plus,
  Flame,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Subject, Goal } from "@/types/database";

const MOODS = [
  { label: "Rough day", emoji: "😔", color: "#EF4444", bg: "#FEF2F2" },
  { label: "Meh", emoji: "😐", color: "#EAB308", bg: "#FFFBEB" },
  { label: "Okay", emoji: "😊", color: "#4B7A9E", bg: "#F0F9FF" },
  { label: "Good", emoji: "😄", color: "#0369A1", bg: "#E0F2FE" },
  { label: "Crushing it", emoji: "🔥", color: "#22C55E", bg: "#DCFCE7" },
];

interface SubjectEntry {
  id: string;
  name: string;
  color: string;
  minutes: number;
  chapter: string;
}

// -- Sub-components --

function SubjectStepper({
  subject,
  color,
  minutes,
  onChange,
  chapter,
  onChapterChange,
}: {
  subject: string;
  color: string;
  minutes: number;
  onChange: (v: number) => void;
  chapter: string;
  onChapterChange: (v: string) => void;
}) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const display = h > 0 ? `${h}h ${m > 0 ? m + "m" : "00m"}` : `${m}m`;

  const step = (delta: number) => {
    onChange(Math.max(0, Math.min(480, minutes + delta)));
  };

  return (
    <div className="flex items-center gap-3 py-2.5 animate-fade-in">
      <span
        className="text-xs font-medium text-white px-3 py-1 rounded-full whitespace-nowrap"
        style={{ background: color }}
      >
        {subject}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          onClick={() => step(-30)}
          disabled={minutes <= 0}
          className="w-10 h-10 rounded-lg border border-border flex items-center justify-center hover:bg-background disabled:opacity-30 transition-colors"
          aria-label={`Decrease ${subject}`}
        >
          <Minus size={18} />
        </button>
        <span className="w-20 text-center text-lg font-mono font-semibold text-text-primary">
          {display}
        </span>
        <button
          onClick={() => step(30)}
          disabled={minutes >= 480}
          className="w-10 h-10 rounded-lg border border-border flex items-center justify-center hover:bg-background disabled:opacity-30 transition-colors"
          aria-label={`Increase ${subject}`}
        >
          <Plus size={18} />
        </button>
      </div>
      <input
        type="text"
        placeholder="Chapter covered..."
        value={chapter}
        onChange={(e) => onChapterChange(e.target.value)}
        className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-border bg-background text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent"
      />
    </div>
  );
}

function MoodSelector({
  selected,
  onSelect,
}: {
  selected: number | null;
  onSelect: (i: number) => void;
}) {
  return (
    <div className="space-y-3 animate-fade-in" style={{ animationDelay: "280ms" }}>
      <h3 className="text-sm font-semibold text-text-primary">Mood</h3>
      <div className="flex gap-2 flex-wrap">
        {MOODS.map((m, i) => {
          const active = selected === i;
          return (
            <button
              key={i}
              onClick={() => onSelect(i)}
              aria-label={m.label}
              aria-pressed={active}
              className="flex flex-col items-center gap-1 px-3 py-2.5 rounded-xl border-2 transition-all duration-150 min-w-[72px]"
              style={{
                borderColor: active ? m.color : "var(--border)",
                background: active ? m.bg : "white",
                transform: active ? "scale(1.08)" : "scale(1)",
              }}
            >
              <span className="text-xl">{m.emoji}</span>
              <span
                className="text-[10px] font-medium"
                style={{ color: active ? m.color : "var(--text-secondary)" }}
              >
                {m.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function SleepSlider({
  value,
  onChange,
}: {
  value: number;
  onChange: (v: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const min = 3, max = 10, step = 0.5;
  const pct = ((value - min) / (max - min)) * 100;
  const fillColor = value >= 7 ? "#0369A1" : value >= 5 ? "#EAB308" : "#EF4444";

  const handlePointer = useCallback(
    (e: React.PointerEvent | PointerEvent) => {
      if (!trackRef.current) return;
      const rect = trackRef.current.getBoundingClientRect();
      const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
      const ratio = x / rect.width;
      const raw = min + ratio * (max - min);
      const snapped = Math.round(raw / step) * step;
      onChange(Math.max(min, Math.min(max, snapped)));
    },
    [onChange]
  );

  const onDown = (e: React.PointerEvent) => {
    handlePointer(e);
    const move = (ev: PointerEvent) => handlePointer(ev);
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="space-y-3 animate-fade-in" style={{ animationDelay: "360ms" }}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text-primary">
          How many hours did you sleep last night?
        </h3>
        <span className="text-lg font-mono font-bold" style={{ color: fillColor }}>
          {value.toFixed(1)} hours
        </span>
      </div>
      <div
        ref={trackRef}
        className="relative h-12 cursor-pointer touch-none select-none"
        onPointerDown={onDown}
      >
        <div className="absolute top-4 left-0 right-0 h-2 rounded-full bg-border">
          <div
            className="h-full rounded-full transition-all duration-75"
            style={{ width: `${pct}%`, background: fillColor }}
          />
        </div>
        <div
          className="absolute top-2 -ml-3 w-6 h-6 rounded-full bg-surface border-2 shadow-md transition-all duration-75"
          style={{ left: `${pct}%`, borderColor: fillColor }}
        />
        <div className="absolute top-9 left-0 right-0 flex justify-between">
          {Array.from({ length: max - min + 1 }).map((_, i) => (
            <span key={i} className="text-[10px] font-mono text-text-secondary">
              {min + i}h
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function NotesSection({
  win,
  waste,
  notes,
  onWin,
  onWaste,
  onNotes,
}: {
  win: string;
  waste: string;
  notes: string;
  onWin: (v: string) => void;
  onWaste: (v: string) => void;
  onNotes: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="animate-fade-in" style={{ animationDelay: "440ms" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 text-sm text-text-secondary hover:text-text-primary transition-colors py-2"
        aria-expanded={open}
      >
        <ChevronRight
          size={16}
          className="transition-transform duration-200"
          style={{ transform: open ? "rotate(90deg)" : "rotate(0deg)" }}
        />
        Add notes (optional)
      </button>
      {open && (
        <div className="space-y-3 mt-2 animate-fade-in">
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">
              Win of the day
            </label>
            <input
              type="text"
              placeholder="What went well?"
              value={win}
              onChange={(e) => onWin(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">
              Waste of the day
            </label>
            <input
              type="text"
              placeholder="What could be better?"
              value={waste}
              onChange={(e) => onWaste(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="text-xs font-medium text-text-secondary block mb-1">
              Notes
            </label>
            <textarea
              placeholder="Anything else..."
              rows={2}
              value={notes}
              onChange={(e) => onNotes(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent resize-none"
            />
          </div>
        </div>
      )}
    </div>
  );
}

function SuccessState({
  streak,
  onEdit,
}: {
  streak: number;
  onEdit: () => void;
}) {
  return (
    <div className="flex flex-col items-center py-12 animate-fade-in">
      <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
        <circle cx="24" cy="24" r="22" fill="#DCFCE7" stroke="#22C55E" strokeWidth="2" />
        <path
          d="M15 24.5 L21 30.5 L33 18.5"
          stroke="#22C55E"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <h2 className="text-2xl font-bold text-text-primary mt-4">Logged!</h2>
      <p className="flex items-center gap-1.5 text-sm text-text-secondary mt-2">
        <Flame size={16} className="text-warning" /> Streak:{" "}
        <strong className="font-mono">{streak} days</strong>
      </p>
      <p className="text-sm text-text-secondary mt-1">
        Nice work today. See you tomorrow night.
      </p>
      <button
        onClick={onEdit}
        className="mt-4 px-5 py-2 text-sm border border-accent text-accent rounded-lg hover:bg-accent/5 transition-colors"
      >
        Edit today&apos;s log
      </button>
    </div>
  );
}

// -- Main page --
export default function LogPage() {
  const [view, setView] = useState<"loading" | "form" | "success">("loading");
  const [userId, setUserId] = useState<string | null>(null);
  const [existingLogId, setExistingLogId] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<SubjectEntry[]>([]);
  const [dailyTarget, setDailyTarget] = useState(480); // minutes
  const [problems, setProblems] = useState(0);
  const [mood, setMood] = useState<number | null>(null);
  const [sleep, setSleep] = useState(7);
  const [win, setWin] = useState("");
  const [waste, setWaste] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [streak, setStreak] = useState(0);
  const [error, setError] = useState("");

  const today = new Date().toISOString().split("T")[0];

  // Load user data on mount
  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();

    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);

      // Fetch subjects, goal, today's log, and streak in parallel
      const [subjectsRes, goalRes, logRes, streakRes] = await Promise.all([
        supabase.from("subjects").select("*").eq("user_id", user.id).order("sort_order"),
        supabase.from("goals").select("daily_hours_target").eq("user_id", user.id).limit(1).single(),
        supabase.from("daily_logs").select("*, log_entries(*)").eq("user_id", user.id).eq("log_date", today).limit(1).single(),
        supabase.from("user_streaks").select("current_streak").eq("user_id", user.id).limit(1).single(),
      ]);

      const userSubjects: Subject[] = subjectsRes.data || [];
      if (goalRes.data) {
        setDailyTarget((goalRes.data.daily_hours_target || 8) * 60);
      }
      if (streakRes.data) {
        setStreak(streakRes.data.current_streak || 0);
      }

      // If log exists for today, populate form
      if (logRes.data) {
        const log = logRes.data;
        setExistingLogId(log.id);
        setMood(log.mood ? log.mood - 1 : null); // DB stores 1-5, UI uses 0-4
        setSleep(log.sleep_hours || 7);
        setProblems(log.problems_solved || 0);
        setWin(log.win_of_day || "");
        setWaste(log.waste_of_day || "");
        setNotes(log.notes || "");

        // Map log entries to subjects
        const entries = (log.log_entries || []) as Array<{ subject_id: string; hours: number; chapter: string | null }>;
        setSubjects(
          userSubjects.map((s) => {
            const entry = entries.find((e) => e.subject_id === s.id);
            return {
              id: s.id,
              name: s.name,
              color: s.color,
              minutes: entry ? Math.round(entry.hours * 60) : 0,
              chapter: entry?.chapter || "",
            };
          })
        );
      } else {
        setSubjects(
          userSubjects.map((s) => ({
            id: s.id,
            name: s.name,
            color: s.color,
            minutes: 0,
            chapter: "",
          }))
        );
      }

      if (!cancelled) setView("form");
    }

    load();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const totalMin = useMemo(
    () => subjects.reduce((sum, s) => sum + s.minutes, 0),
    [subjects]
  );
  const totalH = Math.floor(totalMin / 60);
  const totalM = totalMin % 60;
  const metTarget = totalMin >= dailyTarget;

  const setSubMinutes = (idx: number, val: number) => {
    setSubjects((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, minutes: val } : s))
    );
  };
  const setSubChapter = (idx: number, val: string) => {
    setSubjects((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, chapter: val } : s))
    );
  };

  const dateStr = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const handleSave = async () => {
    if (!userId) return;
    setError("");
    setSaving(true);
    const supabase = createClient();

    const logPayload = {
      user_id: userId,
      log_date: today,
      mood: mood !== null ? mood + 1 : null, // UI 0-4 → DB 1-5
      sleep_hours: sleep,
      problems_solved: problems,
      win_of_day: win || null,
      waste_of_day: waste || null,
      notes: notes || null,
    };

    let logId = existingLogId;

    if (existingLogId) {
      // Update existing log
      const { error: updateErr } = await supabase
        .from("daily_logs")
        .update(logPayload)
        .eq("id", existingLogId);

      if (updateErr) {
        setError(updateErr.message);
        setSaving(false);
        return;
      }

      // Delete old entries, re-insert
      await supabase.from("log_entries").delete().eq("log_id", existingLogId);
    } else {
      // Insert new log
      const { data, error: insertErr } = await supabase
        .from("daily_logs")
        .insert(logPayload)
        .select("id")
        .single();

      if (insertErr || !data) {
        setError(insertErr?.message || "Failed to create log");
        setSaving(false);
        return;
      }
      logId = data.id;
      setExistingLogId(logId);
    }

    // Insert log entries for subjects with > 0 hours
    const entries = subjects
      .filter((s) => s.minutes > 0)
      .map((s) => ({
        log_id: logId!,
        subject_id: s.id,
        hours: s.minutes / 60,
        chapter: s.chapter || null,
      }));

    if (entries.length > 0) {
      const { error: entryErr } = await supabase.from("log_entries").insert(entries);
      if (entryErr) {
        setError(entryErr.message);
        setSaving(false);
        return;
      }
    }

    // Refresh streak
    const { data: streakData } = await supabase
      .from("user_streaks")
      .select("current_streak")
      .eq("user_id", userId)
      .limit(1)
      .single();

    if (streakData) setStreak(streakData.current_streak || 0);

    setSaving(false);
    setView("success");
  };

  if (view === "loading") {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-surface rounded-xl border border-border p-6 md:p-8">
          <div className="flex items-center justify-center py-12">
            <span className="w-6 h-6 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-surface rounded-xl border border-border p-6 md:p-8">
        {view === "success" ? (
          <SuccessState streak={streak} onEdit={() => setView("form")} />
        ) : (
          <>
            {/* Header */}
            <div className="mb-6">
              <span className="text-xs text-text-secondary">{dateStr}</span>
              <h2 className="text-2xl font-bold text-text-primary mt-1">
                {existingLogId ? "Edit your log" : "Log your day"}
              </h2>
              <span className="flex items-center gap-1.5 text-sm text-accent mt-1">
                <Flame size={14} className="text-warning" />
                {streak > 0
                  ? `Day ${streak} — don't break the chain`
                  : "Start your streak today"}
              </span>
            </div>

            {/* Section 1: Study hours */}
            <div className="space-y-1 mb-6">
              <h3 className="text-sm font-semibold text-text-primary mb-2">
                How much did you study?
              </h3>
              {subjects.map((s, i) => (
                <SubjectStepper
                  key={s.id}
                  subject={s.name}
                  color={s.color}
                  minutes={s.minutes}
                  onChange={(v) => setSubMinutes(i, v)}
                  chapter={s.chapter}
                  onChapterChange={(v) => setSubChapter(i, v)}
                />
              ))}
              <div
                className={`flex items-center gap-2 text-sm mt-2 py-2 px-3 rounded-lg ${
                  metTarget
                    ? "bg-success/10 text-success"
                    : "text-text-secondary"
                }`}
              >
                <span>Total:</span>
                <span className="font-mono font-semibold">
                  {totalH}h {totalM > 0 ? `${totalM}m` : "00m"}
                </span>
                <span>/ {dailyTarget / 60}h target</span>
                {metTarget && <CheckCircle2 size={16} />}
              </div>
            </div>

            {/* Section 2: Problems */}
            <div className="mb-6 space-y-3 animate-fade-in" style={{ animationDelay: "200ms" }}>
              <h3 className="text-sm font-semibold text-text-primary">
                DPP / Problems solved today
              </h3>
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={() => setProblems(Math.max(0, problems - 5))}
                  disabled={problems <= 0}
                  className="w-12 h-12 rounded-xl border border-border flex items-center justify-center hover:bg-background disabled:opacity-30 transition-colors"
                >
                  <Minus size={20} />
                </button>
                <span className="text-3xl font-mono font-bold text-text-primary w-16 text-center">
                  {problems}
                </span>
                <button
                  onClick={() => setProblems(problems + 5)}
                  className="w-12 h-12 rounded-xl border border-border flex items-center justify-center hover:bg-background transition-colors"
                >
                  <Plus size={20} />
                </button>
              </div>
            </div>

            {/* Section 3: Mood */}
            <div className="mb-6">
              <MoodSelector selected={mood} onSelect={setMood} />
            </div>

            {/* Section 4: Sleep */}
            <div className="mb-6">
              <SleepSlider value={sleep} onChange={setSleep} />
            </div>

            {/* Section 5: Notes */}
            <div className="mb-6">
              <NotesSection
                win={win}
                waste={waste}
                notes={notes}
                onWin={setWin}
                onWaste={setWaste}
                onNotes={setNotes}
              />
            </div>

            {/* Error */}
            {error && (
              <div className="mb-4 text-danger text-xs bg-danger/5 border border-danger/20 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            {/* Submit */}
            <div className="animate-fade-in" style={{ animationDelay: "500ms" }}>
              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full py-3 bg-accent text-white rounded-lg font-medium text-base hover:bg-accent-hover transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
              >
                {saving ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : existingLogId ? (
                  "Update log"
                ) : (
                  "Save log"
                )}
              </button>
              <p className="text-xs text-text-secondary text-center mt-2">
                Saving for {dateStr}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
