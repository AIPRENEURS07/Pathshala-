"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Calculator,
  Stethoscope,
  Landmark,
  School,
  Shield,
  PlusCircle,
  ArrowRight,
  ArrowLeft,
  Target,
  BookOpen,
  Check,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BRAND_NAME, EXAM_TYPES, SUBJECT_DEFAULTS } from "@/lib/constants";
import type { ExamType } from "@/types/database";

const examIcons: Record<string, React.ComponentType<{ size?: number; className?: string }>> = {
  Calculator,
  Stethoscope,
  Landmark,
  School,
  Shield,
  PlusCircle,
};

const STEPS = [
  { label: "Exam", icon: Target },
  { label: "Goal", icon: BookOpen },
  { label: "Subjects", icon: Check },
];

export default function OnboardingPage() {
  const router = useRouter();
  const supabase = createClient();

  const [step, setStep] = useState(0);
  const [examType, setExamType] = useState<ExamType | null>(null);
  const [examDate, setExamDate] = useState("");
  const [dailyTarget, setDailyTarget] = useState(8);
  const [targetRank, setTargetRank] = useState("");
  const [subjects, setSubjects] = useState<{ name: string; color: string; target_hours_daily: number }[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // When exam type changes, auto-populate subjects
  const handleExamSelect = (type: ExamType) => {
    setExamType(type);
    const defaults = SUBJECT_DEFAULTS[type];
    setSubjects(defaults.map((s) => ({ ...s })));
  };

  const handleNext = () => {
    setError("");
    if (step === 0 && !examType) return setError("Please select your exam");
    if (step === 1 && !examDate) return setError("Please set your exam date");
    if (step < 2) setStep(step + 1);
  };

  const handleFinish = async () => {
    setError("");
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError("Session expired. Please log in again.");
      setLoading(false);
      return;
    }

    // 1. Create goal
    const { error: goalError } = await supabase.from("goals").insert({
      user_id: user.id,
      exam_type: examType!,
      exam_date: examDate,
      daily_hours_target: dailyTarget,
      target_rank: targetRank || null,
    });

    if (goalError) {
      setError(goalError.message);
      setLoading(false);
      return;
    }

    // 2. Create subjects
    const subjectRows = subjects.map((s, i) => ({
      user_id: user.id,
      name: s.name,
      color: s.color,
      target_hours_daily: s.target_hours_daily,
      sort_order: i,
    }));

    const { error: subjError } = await supabase.from("subjects").insert(subjectRows);

    if (subjError) {
      setError(subjError.message);
      setLoading(false);
      return;
    }

    // 3. Create notification prefs with defaults
    await supabase.from("notification_prefs").insert({
      user_id: user.id,
      daily_reminder: true,
      reminder_time: "21:00",
      weekly_test_reminder: true,
      drift_alerts: true,
      guardian_reports: false,
    });

    window.location.href = "/dashboard";
  };

  const updateSubjectHours = (idx: number, hours: number) => {
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, target_hours_daily: hours } : s)));
  };

  const updateSubjectName = (idx: number, name: string) => {
    setSubjects((prev) => prev.map((s, i) => (i === idx ? { ...s, name } : s)));
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-xl">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-text-primary">{BRAND_NAME}</h1>
          <p className="text-sm text-text-secondary mt-1">Let&apos;s set up your study plan</p>
        </div>

        {/* Progress steps */}
        <div className="flex items-center justify-center gap-2 mb-8">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const done = i < step;
            const active = i === step;
            return (
              <div key={s.label} className="flex items-center gap-2">
                {i > 0 && <div className={`w-8 h-0.5 rounded-full ${done ? "bg-accent" : "bg-border"}`} />}
                <div
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    done
                      ? "bg-accent/10 text-accent"
                      : active
                        ? "bg-accent text-white"
                        : "bg-background text-text-secondary border border-border"
                  }`}
                >
                  <Icon size={12} />
                  {s.label}
                </div>
              </div>
            );
          })}
        </div>

        {/* Card */}
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-8 animate-fade-in">
          {/* Step 0: Exam type */}
          {step === 0 && (
            <div>
              <h2 className="text-lg font-bold text-text-primary mb-1">What are you preparing for?</h2>
              <p className="text-sm text-text-secondary mb-6">This helps us set up the right subjects and targets.</p>
              <div className="grid grid-cols-2 gap-3">
                {EXAM_TYPES.map((exam) => {
                  const Icon = examIcons[exam.icon];
                  const active = examType === exam.value;
                  return (
                    <button
                      key={exam.value}
                      onClick={() => handleExamSelect(exam.value)}
                      className={`flex items-center gap-3 p-4 rounded-xl border text-left transition-all ${
                        active
                          ? "border-accent bg-accent/5"
                          : "border-border hover:border-accent/50"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          active ? "bg-accent text-white" : "bg-background text-text-secondary"
                        }`}
                      >
                        {Icon && <Icon size={18} />}
                      </div>
                      <span className="text-sm font-semibold text-text-primary">{exam.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Step 1: Goal details */}
          {step === 1 && (
            <div>
              <h2 className="text-lg font-bold text-text-primary mb-1">Set your target</h2>
              <p className="text-sm text-text-secondary mb-6">When is your exam and how much will you study daily?</p>
              <div className="space-y-5">
                <div>
                  <label className="text-xs font-semibold text-text-primary uppercase tracking-wide block mb-1.5">
                    Exam date
                  </label>
                  <input
                    type="date"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all"
                  />
                  {examDate && (
                    <p className="text-xs text-text-secondary mt-1">
                      {Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000))} days remaining
                    </p>
                  )}
                </div>

                <div>
                  <label className="text-xs font-semibold text-text-primary uppercase tracking-wide block mb-1.5">
                    Daily study target
                  </label>
                  <div className="flex items-center gap-4">
                    <input
                      type="range"
                      min={2}
                      max={14}
                      step={0.5}
                      value={dailyTarget}
                      onChange={(e) => setDailyTarget(Number(e.target.value))}
                      className="flex-1 accent-accent"
                    />
                    <span className="text-lg font-bold font-mono text-text-primary w-16 text-center">
                      {dailyTarget}h
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary mt-1">
                    {dailyTarget <= 4 ? "Light" : dailyTarget <= 8 ? "Moderate" : "Intense"} study schedule
                  </p>
                </div>

                <div>
                  <label className="text-xs font-semibold text-text-primary uppercase tracking-wide block mb-1.5">
                    Target rank / score (optional)
                  </label>
                  <input
                    type="text"
                    value={targetRank}
                    onChange={(e) => setTargetRank(e.target.value)}
                    placeholder="e.g. Top 500, 650+, AIR under 1000"
                    className="w-full px-4 py-3 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Subjects confirmation */}
          {step === 2 && (
            <div>
              <h2 className="text-lg font-bold text-text-primary mb-1">Your subjects</h2>
              <p className="text-sm text-text-secondary mb-6">
                We&apos;ve pre-filled based on {EXAM_TYPES.find((e) => e.value === examType)?.label}. Adjust as needed.
              </p>
              <div className="space-y-3">
                {subjects.map((subj, i) => (
                  <div key={i} className="flex items-center gap-3 p-4 rounded-xl border border-border">
                    <div className="w-3 h-3 rounded-full shrink-0" style={{ background: subj.color }} />
                    <input
                      type="text"
                      value={subj.name}
                      onChange={(e) => updateSubjectName(i, e.target.value)}
                      className="flex-1 bg-transparent text-sm font-semibold text-text-primary focus:outline-none"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0.5}
                        max={8}
                        step={0.5}
                        value={subj.target_hours_daily}
                        onChange={(e) => updateSubjectHours(i, Number(e.target.value))}
                        className="w-16 px-2 py-1 bg-background border border-border rounded-lg text-sm text-text-primary text-center focus:outline-none focus:border-accent"
                      />
                      <span className="text-xs text-text-secondary">h/day</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 p-3 rounded-lg bg-background border border-border">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text-secondary">Total daily target</span>
                  <span className="font-bold font-mono text-text-primary">
                    {subjects.reduce((s, sub) => s + sub.target_hours_daily, 0)}h
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="mt-4 flex items-center gap-2 text-danger text-xs bg-danger/5 border border-danger/20 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-8">
            {step > 0 ? (
              <button
                onClick={() => setStep(step - 1)}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-text-secondary hover:text-text-primary transition-colors"
              >
                <ArrowLeft size={16} /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 2 ? (
              <button
                onClick={handleNext}
                className="flex items-center gap-2 px-6 py-2.5 bg-accent text-white rounded-lg text-sm font-semibold hover:bg-accent-hover active:scale-[0.98] transition-all"
              >
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button
                onClick={handleFinish}
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2.5 bg-accent text-white rounded-lg text-sm font-semibold hover:bg-accent-hover active:scale-[0.98] transition-all disabled:opacity-60"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>Start studying <ArrowRight size={16} /></>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
