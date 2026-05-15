"use client";

import { useState, useEffect, useCallback } from "react";
import {
  ClipboardCheck,
  Clock,
  TrendingUp,
  TrendingDown,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
  Camera,
  PencilLine,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { useCounter } from "@/hooks/use-counter";
import { ProgressRing } from "@/components/ui/progress-ring";
import { createClient } from "@/lib/supabase/client";
import type { Test as DBTest, TestQuestion, Confidence } from "@/types/database";

// -- Types --
type View = "list" | "test" | "results";

interface TestListItem {
  id: string;
  title: string;
  test_date: string;
  subjects: string[];
  score: number | null;
  total_marks: number;
  time_taken_seconds: number | null;
  test_type: string;
}

interface TestStats {
  totalTests: number;
  avgScore: number;
  bestScore: number;
  improvement: number;
}

interface Question {
  id: number;
  subj: string;
  text: string;
  type: "mcq" | "numerical";
  options?: string[];
  correct: number;
  plus: number;
  minus: number;
}

// -- Hardcoded questions (content task to replace later) --
const QUESTIONS: Question[] = [
  { id: 1, subj: "Physics", text: "A body of mass 5 kg is thrown vertically upward with a velocity of 20 m/s. What is the maximum height reached? (Take g = 10 m/s\u00B2)", type: "mcq", options: ["10 m", "15 m", "20 m", "25 m"], correct: 2, plus: 4, minus: 1 },
  { id: 2, subj: "Physics", text: "A car accelerates uniformly from rest to 72 km/h in 10 seconds. What is the distance covered during this time?", type: "mcq", options: ["50 m", "100 m", "150 m", "200 m"], correct: 1, plus: 4, minus: 1 },
  { id: 3, subj: "Chemistry", text: "The number of moles of oxygen atoms in 36 g of water is:", type: "mcq", options: ["1", "2", "3", "4"], correct: 1, plus: 4, minus: 1 },
  { id: 4, subj: "Chemistry", text: "Which of the following is NOT a colligative property?", type: "mcq", options: ["Osmotic pressure", "Elevation in boiling point", "Optical activity", "Depression in freezing point"], correct: 2, plus: 4, minus: 1 },
  { id: 5, subj: "Math", text: "If sin \u03B8 + cos \u03B8 = \u221A2, then find the value of sin\u2076\u03B8 + cos\u2076\u03B8.", type: "numerical", correct: 0.25, plus: 4, minus: 0 },
  { id: 6, subj: "Physics", text: "Two blocks of masses 3 kg and 5 kg are connected by a light string passing over a frictionless pulley. Find the acceleration of the system. (g = 10 m/s\u00B2)", type: "mcq", options: ["1.25 m/s\u00B2", "2.5 m/s\u00B2", "3.75 m/s\u00B2", "5 m/s\u00B2"], correct: 1, plus: 4, minus: 1 },
  { id: 7, subj: "Math", text: "The sum of first 20 terms of the AP: 3, 7, 11, 15, ... is:", type: "mcq", options: ["820", "830", "840", "850"], correct: 2, plus: 4, minus: 1 },
];

const SUBJ_COLORS: Record<string, string> = { Physics: "#0369A1", Chemistry: "#0891B2", Math: "#0E7490" };

function scoreColor(pct: number) {
  return pct >= 70 ? "var(--success)" : pct >= 50 ? "var(--warning)" : "var(--danger)";
}

function formatTime(seconds: number | null): string {
  if (seconds == null) return "--";
  const mins = Math.round(seconds / 60);
  return `${mins} min`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function computeStats(tests: TestListItem[]): TestStats {
  const scored = tests.filter((t) => t.score != null && t.total_marks > 0);
  const totalTests = tests.length;

  if (scored.length === 0) {
    return { totalTests, avgScore: 0, bestScore: 0, improvement: 0 };
  }

  const percentages = scored.map((t) => Math.round(((t.score ?? 0) / t.total_marks) * 100));
  const avgScore = Math.round(percentages.reduce((a, b) => a + b, 0) / percentages.length);
  const bestScore = Math.max(...percentages);

  // Improvement: compare average of the last 3 tests vs the 3 before that
  let improvement = 0;
  if (scored.length >= 4) {
    const recent = percentages.slice(0, 3);
    const older = percentages.slice(3, 6);
    const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
    const olderAvg = older.reduce((a, b) => a + b, 0) / older.length;
    improvement = Math.round(recentAvg - olderAvg);
  } else if (scored.length >= 2) {
    improvement = percentages[0] - percentages[percentages.length - 1];
  }

  return { totalTests, avgScore, bestScore, improvement };
}

// -- Test List View --
function TestListView({
  tests,
  stats,
  loading,
  onStartTest,
  onViewResult,
}: {
  tests: TestListItem[];
  stats: TestStats;
  loading: boolean;
  onStartTest: () => void;
  onViewResult: (t: TestListItem) => void;
}) {
  const [filter, setFilter] = useState("All");
  const filters = ["All", "weekly", "monthly", "chapter"];
  const filtered = filter === "All" ? tests : tests.filter((t) => t.test_type === filter);
  const taken = useCounter(stats.totalTests, 600, 100);
  const avg = useCounter(stats.avgScore, 700, 200);
  const best = useCounter(stats.bestScore, 700, 300);

  const filterLabels: Record<string, string> = { All: "All", weekly: "Weekly", monthly: "Monthly", chapter: "Chapter" };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-2xl font-bold text-text-primary">Tests</h2>
        <button onClick={onStartTest} className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors">
          <ClipboardCheck size={16} /> Take a Test
        </button>
      </div>

      {/* Scoreboard */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-surface rounded-xl border border-border p-4 text-center animate-fade-in">
          <div className="text-2xl font-bold font-mono text-text-primary">{loading ? "--" : taken}</div>
          <div className="text-xs text-text-secondary mt-1">Tests taken</div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-4 text-center animate-fade-in" style={{ animationDelay: "50ms" }}>
          <div className="text-2xl font-bold font-mono text-text-primary">{loading ? "--" : `${avg}%`}</div>
          <div className="text-xs text-text-secondary mt-1">Average score</div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-4 text-center animate-fade-in" style={{ animationDelay: "100ms" }}>
          <div className="text-2xl font-bold font-mono text-success">{loading ? "--" : `${best}%`}</div>
          <div className="text-xs text-text-secondary mt-1">Best score</div>
        </div>
        <div className="bg-surface rounded-xl border border-border p-4 text-center animate-fade-in" style={{ animationDelay: "150ms" }}>
          <div className="text-2xl font-bold font-mono flex items-center justify-center gap-1" style={{ color: stats.improvement >= 0 ? "var(--success)" : "var(--danger)" }}>
            {loading ? "--" : (
              <>
                {stats.improvement >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                {Math.abs(stats.improvement)}%
              </>
            )}
          </div>
          <div className="text-xs text-text-secondary mt-1">Improvement</div>
        </div>
      </div>

      {/* Filter pills */}
      <div className="flex gap-2">
        {filters.map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === f ? "bg-accent text-white" : "bg-background text-text-secondary hover:bg-border/50"
            }`}
          >
            {filterLabels[f] || f}
          </button>
        ))}
      </div>

      {/* Test cards */}
      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-text-secondary gap-2">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-sm">Loading tests...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-surface rounded-xl border border-border p-8 text-center animate-fade-in">
            <ClipboardCheck size={32} className="mx-auto text-text-secondary mb-2" />
            <p className="text-sm text-text-secondary">No tests yet. Take your first test to get started.</p>
          </div>
        ) : (
          filtered.map((t, i) => {
            const pct = t.score != null && t.total_marks > 0 ? Math.round((t.score / t.total_marks) * 100) : null;
            return (
              <div key={t.id} className="bg-surface rounded-xl border border-border p-4 flex flex-col md:flex-row md:items-center gap-4 animate-fade-in" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-text-primary">{t.title}</div>
                  <div className="text-xs text-text-secondary mt-0.5">{formatDate(t.test_date)}</div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {t.subjects.map((s) => (
                      <span key={s} className="text-[10px] text-white font-medium px-2 py-0.5 rounded-full" style={{ background: SUBJ_COLORS[s] || "#6366F1" }}>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-center">
                    {pct != null ? (
                      <>
                        <span className="text-xl font-bold font-mono" style={{ color: scoreColor(pct) }}>{pct}%</span>
                        <div className="text-[10px] text-text-secondary">{t.score}/{t.total_marks} marks</div>
                      </>
                    ) : (
                      <span className="text-sm text-text-secondary">No score</span>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <button onClick={() => onViewResult(t)} className="text-xs text-accent font-medium hover:underline">
                      View Results
                    </button>
                    <span className="flex items-center gap-1 text-[10px] text-text-secondary">
                      <Clock size={11} /> {formatTime(t.time_taken_seconds)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// -- Active Test View --
function ActiveTestView({ onEnd }: { onEnd: (answers: Record<number, number>, confidence: Record<number, string>, timeTaken: number) => void }) {
  const [qIdx, setQIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [confidence, setConfidence] = useState<Record<number, string>>({});
  const [numInput, setNumInput] = useState("");
  const [timeLeft, setTimeLeft] = useState(45 * 60);
  const [startTime] = useState(() => Date.now());

  useEffect(() => {
    const iv = setInterval(() => setTimeLeft((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(iv);
  }, []);

  const q = QUESTIONS[qIdx];
  const totalQ = QUESTIONS.length;
  const mm = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const ss = String(timeLeft % 60).padStart(2, "0");
  const timerColor = timeLeft < 300 ? "text-danger" : timeLeft < 600 ? "text-warning" : "text-text-primary";

  const selectOption = (i: number) => setAnswers({ ...answers, [q.id]: i });
  const setConf = (c: string) => setConfidence({ ...confidence, [q.id]: c });

  const go = (d: number) => {
    if (q.type === "numerical" && numInput !== "") {
      setAnswers({ ...answers, [q.id]: parseFloat(numInput) });
    }
    const next = Math.max(0, Math.min(totalQ - 1, qIdx + d));
    setQIdx(next);
    const nextQ = QUESTIONS[next];
    setNumInput(nextQ?.type === "numerical" && answers[nextQ.id] != null ? String(answers[nextQ.id]) : "");
  };

  const allAnswered = QUESTIONS.every((qq) => answers[qq.id] != null);

  const handleSubmit = () => {
    const timeTaken = Math.round((Date.now() - startTime) / 1000);
    if (q.type === "numerical" && numInput !== "") {
      const updated = { ...answers, [q.id]: parseFloat(numInput) };
      onEnd(updated, confidence, timeTaken);
    } else {
      onEnd(answers, confidence, timeTaken);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      {/* Top bar */}
      <div className="flex items-center justify-between px-6 py-3 border-b border-border bg-surface">
        <div className={`flex items-center gap-2 font-mono font-medium ${timerColor}`}>
          <Clock size={16} /> {mm}:{ss} remaining
        </div>
        <div className="text-sm font-medium text-text-primary">Q {qIdx + 1} / {totalQ}</div>
        <button onClick={() => {
          const timeTaken = Math.round((Date.now() - startTime) / 1000);
          onEnd(answers, confidence, timeTaken);
        }} className="flex items-center gap-1.5 px-3 py-1.5 border border-danger text-danger rounded-lg text-xs font-medium hover:bg-danger/5">
          <X size={14} /> End Test
        </button>
      </div>

      {/* Question card */}
      <div className="flex-1 overflow-y-auto px-4 py-6 md:px-8">
        <div className="mx-auto max-w-2xl bg-surface rounded-xl border border-border p-6">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold text-text-secondary">Q{q.id}</span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-white font-medium px-2 py-0.5 rounded-full" style={{ background: SUBJ_COLORS[q.subj] }}>
                {q.subj}
              </span>
              <span className="text-xs font-mono text-text-secondary">+{q.plus} / &minus;{q.minus}</span>
            </div>
          </div>
          <p className="text-sm text-text-primary leading-relaxed mb-5">{q.text}</p>

          {q.type === "mcq" && q.options ? (
            <div className="space-y-2">
              {q.options.map((opt, i) => (
                <button key={i} onClick={() => selectOption(i)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg border text-left text-sm transition-colors ${
                    answers[q.id] === i
                      ? "border-accent bg-accent/5 text-text-primary"
                      : "border-border text-text-primary hover:border-accent/50"
                  }`}
                >
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium shrink-0 ${
                    answers[q.id] === i ? "bg-accent text-white" : "bg-background text-text-secondary"
                  }`}>
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className="flex-1">{opt}</span>
                  {answers[q.id] === i && <Check size={16} className="text-accent" />}
                </button>
              ))}
            </div>
          ) : (
            <div>
              <label className="text-xs text-text-secondary block mb-1">Enter your answer</label>
              <input type="number" value={numInput} onChange={(e) => setNumInput(e.target.value)} placeholder="0"
                className="w-full px-4 py-3 bg-background border border-border rounded-lg text-sm font-mono text-text-primary focus:outline-none focus:border-accent"
              />
            </div>
          )}

          {/* Confidence */}
          <div className="mt-5 pt-4 border-t border-border">
            <span className="text-xs text-text-secondary">How sure are you?</span>
            <div className="flex gap-2 mt-2">
              {(["Sure", "Maybe", "Guessing"] as const).map((c, i) => {
                const colors = ["bg-accent", "bg-warning", "bg-danger"];
                const active = confidence[q.id] === c;
                return (
                  <button key={c} onClick={() => setConf(c)}
                    className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      active ? `${colors[i]} text-white` : "border border-border text-text-secondary hover:border-accent/50"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Upload */}
          <div className="mt-4 flex items-center gap-2 p-3 border border-dashed border-border rounded-lg text-text-secondary">
            <Camera size={18} />
            <span className="text-xs">Upload rough work (optional)</span>
          </div>
        </div>
      </div>

      {/* Bottom bar */}
      <div className="flex items-center justify-between px-6 py-3 border-t border-border bg-surface">
        <button onClick={() => go(-1)} disabled={qIdx === 0}
          className="flex items-center gap-1.5 px-4 py-2 border border-border rounded-lg text-sm text-text-primary disabled:opacity-40 hover:bg-background transition-colors"
        >
          <ChevronLeft size={16} /> Previous
        </button>
        <div className="hidden md:flex items-center gap-1.5">
          {QUESTIONS.map((qq, i) => (
            <button key={i} onClick={() => setQIdx(i)}
              className={`w-3 h-3 rounded-full transition-colors ${
                i === qIdx ? "bg-accent ring-2 ring-accent/30" : answers[qq.id] != null ? "bg-accent/50" : "bg-border"
              }`}
              aria-label={`Question ${i + 1}`}
            />
          ))}
        </div>
        {qIdx < totalQ - 1 ? (
          <button onClick={() => go(1)} className="flex items-center gap-1.5 px-4 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors">
            Next <ChevronRight size={16} />
          </button>
        ) : (
          <button onClick={handleSubmit}
            className={`px-5 py-2 bg-success text-white rounded-lg text-sm font-medium transition-colors ${allAnswered ? "animate-pulse" : ""}`}
          >
            Submit Test
          </button>
        )}
      </div>
    </div>
  );
}

// -- Results View --
function TestResultsView({
  testId,
  testTitle,
  testScore,
  testTotalMarks,
  testTimeTaken,
  inMemoryAnswers,
  inMemoryConfidence,
  onBack,
}: {
  testId: string | null;
  testTitle: string;
  testScore: number;
  testTotalMarks: number;
  testTimeTaken: number | null;
  inMemoryAnswers: Record<number, number> | null;
  inMemoryConfidence: Record<number, string> | null;
  onBack: () => void;
}) {
  const [dbQuestions, setDbQuestions] = useState<TestQuestion[] | null>(null);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [expanded, setExpanded] = useState<Record<number | string, boolean>>({});

  const pct = testTotalMarks > 0 ? Math.round((testScore / testTotalMarks) * 100) : 0;
  const animScore = useCounter(pct, 1000, 300);
  const marksStr = `${testScore}/${testTotalMarks}`;
  const timeStr = formatTime(testTimeTaken);

  // Fetch question-level data from DB when viewing an existing test
  useEffect(() => {
    if (!testId) return;
    // If we have in-memory answers, the data was just saved -- no need to re-fetch
    if (inMemoryAnswers) return;

    const supabase = createClient();
    setLoadingQuestions(true);

    supabase
      .from("test_questions")
      .select("*")
      .eq("test_id", testId)
      .order("question_number")
      .then(({ data }) => {
        setDbQuestions(data || []);
        setLoadingQuestions(false);
      });
  }, [testId, inMemoryAnswers]);

  // Build the question review list from either in-memory or DB data
  const qReview = (() => {
    if (inMemoryAnswers) {
      // Just-completed test: use hardcoded QUESTIONS + in-memory answers
      return QUESTIONS.map((q) => {
        const userAns = inMemoryAnswers[q.id];
        const isCorrect = q.type === "mcq"
          ? userAns === q.correct
          : userAns != null && Math.abs(userAns - q.correct) < 0.01;
        return {
          key: q.id,
          questionNumber: q.id,
          subject: q.subj,
          questionText: q.text,
          questionType: q.type,
          options: q.options || null,
          correctAnswer: q.type === "mcq" && q.options ? q.options[q.correct] : String(q.correct),
          studentAnswer: q.type === "mcq" && q.options && userAns != null ? q.options[userAns] : (userAns != null ? String(userAns) : null),
          isCorrect,
          confidence: inMemoryConfidence?.[q.id] || null,
        };
      });
    }

    if (dbQuestions) {
      return dbQuestions.map((tq) => ({
        key: tq.id,
        questionNumber: tq.question_number,
        subject: tq.subject || "General",
        questionText: tq.question_text,
        questionType: tq.question_type || "mcq",
        options: tq.options,
        correctAnswer: tq.correct_answer,
        studentAnswer: tq.student_answer,
        isCorrect: tq.is_correct ?? false,
        confidence: tq.confidence,
      }));
    }

    return [];
  })();

  // Compute subject breakdown from question review data
  const subjectBreakdown = (() => {
    const map: Record<string, { correct: number; total: number; marksAwarded: number; marksPossible: number }> = {};
    if (inMemoryAnswers) {
      QUESTIONS.forEach((q) => {
        if (!map[q.subj]) map[q.subj] = { correct: 0, total: 0, marksAwarded: 0, marksPossible: 0 };
        const entry = map[q.subj];
        entry.total++;
        entry.marksPossible += q.plus;
        const userAns = inMemoryAnswers[q.id];
        const isCorrect = q.type === "mcq"
          ? userAns === q.correct
          : userAns != null && Math.abs(userAns - q.correct) < 0.01;
        if (isCorrect) {
          entry.correct++;
          entry.marksAwarded += q.plus;
        } else if (userAns != null) {
          entry.marksAwarded -= q.minus;
        }
      });
    } else if (dbQuestions) {
      dbQuestions.forEach((tq) => {
        const subj = tq.subject || "General";
        if (!map[subj]) map[subj] = { correct: 0, total: 0, marksAwarded: 0, marksPossible: 0 };
        const entry = map[subj];
        entry.total++;
        entry.marksPossible += tq.marks_possible;
        entry.marksAwarded += tq.marks_awarded;
        if (tq.is_correct) entry.correct++;
      });
    }
    return Object.entries(map).map(([name, data]) => ({
      name,
      score: `${Math.max(0, data.marksAwarded)}/${data.marksPossible}`,
      pct: data.marksPossible > 0 ? Math.round((Math.max(0, data.marksAwarded) / data.marksPossible) * 100) : 0,
    }));
  })();

  // Compute confidence calibration from question review data
  const confTable = (() => {
    const map: Record<string, { right: number; wrong: number }> = {
      Sure: { right: 0, wrong: 0 },
      Maybe: { right: 0, wrong: 0 },
      Guessing: { right: 0, wrong: 0 },
    };
    // Map lowercase DB values to display labels
    const confMap: Record<string, string> = { sure: "Sure", maybe: "Maybe", guessing: "Guessing", Sure: "Sure", Maybe: "Maybe", Guessing: "Guessing" };

    qReview.forEach((q) => {
      const label = q.confidence ? confMap[q.confidence] || q.confidence : null;
      if (label && map[label]) {
        if (q.isCorrect) map[label].right++;
        else map[label].wrong++;
      }
    });

    return Object.entries(map)
      .filter(([, v]) => v.right > 0 || v.wrong > 0)
      .map(([conf, v]) => ({ conf, right: v.right, wrong: v.wrong }));
  })();

  const overconfidentCount = confTable.find((c) => c.conf === "Sure")?.wrong || 0;

  return (
    <div className="space-y-5">
      {/* Hero */}
      <div className="bg-surface rounded-xl border border-border p-6 flex flex-col md:flex-row items-center gap-6 animate-fade-in">
        <ProgressRing percent={pct} size={140} stroke={10} color={scoreColor(pct)}>
          <span className="text-3xl font-bold font-mono" style={{ color: scoreColor(pct) }}>{animScore}%</span>
        </ProgressRing>
        <div className="space-y-2 text-center md:text-left">
          <div className="text-base font-semibold text-text-primary">{testTitle}</div>
          <div className="text-lg font-bold font-mono text-text-primary">{marksStr} marks</div>
          <div className="flex items-center gap-1.5 text-sm text-text-secondary justify-center md:justify-start">
            <Clock size={14} /> Completed in {timeStr}
          </div>
        </div>
      </div>

      {/* Subject breakdown */}
      {subjectBreakdown.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {subjectBreakdown.map((s, i) => (
            <div key={s.name} className="bg-surface rounded-xl border border-border p-4 animate-fade-in" style={{ animationDelay: `${400 + i * 100}ms` }}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] text-white font-medium px-2 py-0.5 rounded-full" style={{ background: SUBJ_COLORS[s.name] || "#6366F1" }}>
                  {s.name}
                </span>
                <span className="text-sm font-mono text-text-primary">{s.score} ({s.pct}%)</span>
              </div>
              <div className="h-1.5 bg-border rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${s.pct}%`, background: SUBJ_COLORS[s.name] || "#6366F1" }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confidence calibration */}
      {confTable.length > 0 && (
        <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "600ms" }}>
          <h3 className="text-sm font-semibold text-text-primary mb-3">Confidence Calibration</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-text-secondary border-b border-border">
                <th className="text-left py-2">Confidence</th>
                <th className="text-center py-2">Correct</th>
                <th className="text-center py-2">Wrong</th>
              </tr>
            </thead>
            <tbody>
              {confTable.map((r) => (
                <tr key={r.conf} className="border-b border-border/50 last:border-0">
                  <td className="py-2 text-text-primary font-medium">{r.conf}</td>
                  <td className="py-2 text-center font-mono text-success">{r.right}</td>
                  <td className={`py-2 text-center font-mono ${r.wrong > 2 ? "text-danger font-bold" : "text-text-primary"}`}>{r.wrong}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {overconfidentCount > 0 && (
            <p className="text-xs text-warning mt-3">You were overconfident on {overconfidentCount} question{overconfidentCount > 1 ? "s" : ""}. Review these.</p>
          )}
        </div>
      )}

      {/* Question review */}
      <div className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "700ms" }}>
        <h3 className="text-sm font-semibold text-text-primary mb-3">Question Review</h3>
        {loadingQuestions ? (
          <div className="flex items-center justify-center py-8 text-text-secondary gap-2">
            <Loader2 size={18} className="animate-spin" />
            <span className="text-sm">Loading questions...</span>
          </div>
        ) : qReview.length === 0 ? (
          <p className="text-sm text-text-secondary py-4 text-center">No question data available for this test.</p>
        ) : (
          <div className="space-y-1">
            {qReview.map((q) => (
              <div key={q.key} className="border border-border/50 rounded-lg overflow-hidden">
                <button
                  onClick={() => setExpanded((e) => ({ ...e, [q.key]: !e[q.key] }))}
                  className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-background/50 transition-colors"
                >
                  <span className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${q.isCorrect ? "bg-success" : "bg-danger"}`}>
                    {q.isCorrect ? <Check size={12} className="text-white" /> : <X size={12} className="text-white" />}
                  </span>
                  <span className="text-xs font-medium text-text-secondary">Q{q.questionNumber}</span>
                  <span className="text-[10px] text-white px-1.5 py-0.5 rounded-full" style={{ background: SUBJ_COLORS[q.subject] || "#6366F1" }}>{q.subject}</span>
                  <span className="text-[10px] text-text-secondary ml-auto">{q.confidence || "\u2014"}</span>
                  <span className="text-xs text-text-secondary">{expanded[q.key] ? "\u25BE" : "\u25B8"}</span>
                </button>
                {expanded[q.key] && (
                  <div className="px-4 pb-3 pt-1 bg-background/30 border-t border-border/50">
                    {q.questionText && <p className="text-xs text-text-primary mb-2">{q.questionText}</p>}
                    <div className="flex flex-col gap-1 text-xs">
                      <span className="text-text-secondary">
                        Your answer: <strong>{q.studentAnswer ?? "\u2014"}</strong>
                      </span>
                      <span className="text-text-secondary">
                        Correct: <strong className="text-success">{q.correctAnswer ?? "\u2014"}</strong>
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3 animate-fade-in" style={{ animationDelay: "800ms" }}>
        <button className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors">
          <PencilLine size={15} /> Log Errors
        </button>
        <button className="flex items-center gap-2 px-5 py-2.5 border border-accent text-accent rounded-lg text-sm font-medium hover:bg-accent/5 transition-colors">
          <RefreshCw size={15} /> Retake Test
        </button>
        <button onClick={onBack} className="text-sm text-accent font-medium hover:underline">
          &larr; Back to Tests
        </button>
      </div>
    </div>
  );
}

// -- Page --
export default function TestsPage() {
  const [view, setView] = useState<View>("list");
  const [tests, setTests] = useState<TestListItem[]>([]);
  const [stats, setStats] = useState<TestStats>({ totalTests: 0, avgScore: 0, bestScore: 0, improvement: 0 });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // For results view
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [selectedTestTitle, setSelectedTestTitle] = useState("");
  const [selectedTestScore, setSelectedTestScore] = useState(0);
  const [selectedTestTotalMarks, setSelectedTestTotalMarks] = useState(0);
  const [selectedTestTimeTaken, setSelectedTestTimeTaken] = useState<number | null>(null);
  const [inMemoryAnswers, setInMemoryAnswers] = useState<Record<number, number> | null>(null);
  const [inMemoryConfidence, setInMemoryConfidence] = useState<Record<number, string> | null>(null);

  const supabase = createClient();

  const fetchTests = useCallback(async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("tests")
      .select("id, title, test_date, subjects, score, total_marks, time_taken_seconds, test_type")
      .eq("user_id", user.id)
      .order("test_date", { ascending: false });

    if (error) {
      console.error("Error fetching tests:", error);
      setLoading(false);
      return;
    }

    const items: TestListItem[] = (data || []).map((t) => ({
      id: t.id,
      title: t.title,
      test_date: t.test_date,
      subjects: t.subjects || [],
      score: t.score,
      total_marks: t.total_marks,
      time_taken_seconds: t.time_taken_seconds,
      test_type: t.test_type,
    }));

    setTests(items);
    setStats(computeStats(items));
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchTests();
  }, [fetchTests]);

  const handleStartTest = () => setView("test");

  const handleViewResult = (t: TestListItem) => {
    setSelectedTestId(t.id);
    setSelectedTestTitle(t.title);
    setSelectedTestScore(t.score ?? 0);
    setSelectedTestTotalMarks(t.total_marks);
    setSelectedTestTimeTaken(t.time_taken_seconds);
    setInMemoryAnswers(null);
    setInMemoryConfidence(null);
    setView("results");
  };

  const handleEndTest = async (answers: Record<number, number>, confidence: Record<number, string>, timeTaken: number) => {
    setSaving(true);

    // Compute score from hardcoded QUESTIONS
    let totalScore = 0;
    let totalMarks = 0;
    const subjects = new Set<string>();
    const questionRows: Array<{
      question_number: number;
      subject: string;
      question_type: "mcq" | "numerical";
      question_text: string;
      options: string[] | null;
      correct_answer: string;
      student_answer: string | null;
      is_correct: boolean;
      confidence: Confidence | null;
      marks_awarded: number;
      marks_possible: number;
    }> = [];

    QUESTIONS.forEach((q) => {
      subjects.add(q.subj);
      totalMarks += q.plus;
      const userAns = answers[q.id];
      const isCorrect = q.type === "mcq"
        ? userAns === q.correct
        : userAns != null && Math.abs(userAns - q.correct) < 0.01;

      let marksAwarded = 0;
      if (isCorrect) {
        marksAwarded = q.plus;
      } else if (userAns != null) {
        marksAwarded = -q.minus;
      }
      totalScore += marksAwarded;

      const confValue = confidence[q.id];
      const confLower = confValue ? (confValue.toLowerCase() as Confidence) : null;

      questionRows.push({
        question_number: q.id,
        subject: q.subj,
        question_type: q.type,
        question_text: q.text,
        options: q.options || null,
        correct_answer: q.type === "mcq" && q.options ? q.options[q.correct] : String(q.correct),
        student_answer: userAns != null ? (q.type === "mcq" && q.options ? q.options[userAns] : String(userAns)) : null,
        is_correct: isCorrect,
        confidence: confLower,
        marks_awarded: marksAwarded,
        marks_possible: q.plus,
      });
    });

    // Clamp total score to 0 minimum for display
    const displayScore = Math.max(0, totalScore);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      // Fallback: show results from in-memory
      setSelectedTestId(null);
      setSelectedTestTitle("Practice Test");
      setSelectedTestScore(displayScore);
      setSelectedTestTotalMarks(totalMarks);
      setSelectedTestTimeTaken(timeTaken);
      setInMemoryAnswers(answers);
      setInMemoryConfidence(confidence);
      setView("results");
      return;
    }

    const testTitle = `Practice Test \u2014 ${new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

    // Insert the test row
    const { data: testRow, error: testError } = await supabase
      .from("tests")
      .insert({
        user_id: user.id,
        title: testTitle,
        test_type: "custom" as const,
        total_marks: totalMarks,
        score: displayScore,
        duration_minutes: Math.ceil(timeTaken / 60),
        time_taken_seconds: timeTaken,
        test_date: new Date().toISOString().split("T")[0],
        subjects: Array.from(subjects),
        chapters: [],
      })
      .select("id")
      .single();

    if (testError) {
      console.error("Error saving test:", testError);
      // Fallback: show results from in-memory even if save failed
      setSelectedTestId(null);
      setSelectedTestTitle(testTitle);
      setSelectedTestScore(displayScore);
      setSelectedTestTotalMarks(totalMarks);
      setSelectedTestTimeTaken(timeTaken);
      setInMemoryAnswers(answers);
      setInMemoryConfidence(confidence);
      setSaving(false);
      setView("results");
      return;
    }

    const testId = testRow.id;

    // Insert question rows
    const { error: qError } = await supabase
      .from("test_questions")
      .insert(questionRows.map((q) => ({ ...q, test_id: testId })));

    if (qError) {
      console.error("Error saving test questions:", qError);
    }

    setSaving(false);

    // Show results
    setSelectedTestId(testId);
    setSelectedTestTitle(testTitle);
    setSelectedTestScore(displayScore);
    setSelectedTestTotalMarks(totalMarks);
    setSelectedTestTimeTaken(timeTaken);
    setInMemoryAnswers(answers);
    setInMemoryConfidence(confidence);
    setView("results");
  };

  const handleBackToList = () => {
    setView("list");
    // Refresh the list to include any newly saved test
    fetchTests();
  };

  if (saving) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] gap-3 text-text-secondary">
        <Loader2 size={24} className="animate-spin" />
        <span className="text-sm font-medium">Saving your results...</span>
      </div>
    );
  }

  if (view === "test") {
    return <ActiveTestView onEnd={handleEndTest} />;
  }

  if (view === "results") {
    return (
      <TestResultsView
        testId={selectedTestId}
        testTitle={selectedTestTitle}
        testScore={selectedTestScore}
        testTotalMarks={selectedTestTotalMarks}
        testTimeTaken={selectedTestTimeTaken}
        inMemoryAnswers={inMemoryAnswers}
        inMemoryConfidence={inMemoryConfidence}
        onBack={handleBackToList}
      />
    );
  }

  return <TestListView tests={tests} stats={stats} loading={loading} onStartTest={handleStartTest} onViewResult={handleViewResult} />;
}
