"use client";

import { useState, useEffect } from "react";
import {
  Trophy,
  Flame,
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronUp,
  Check,
  X,
  Camera,
  Zap,
  Target,
  Sunrise,
  ClipboardCheck,
  Loader2,
  Send,
} from "lucide-react";
import { useCounter } from "@/hooks/use-counter";
import { createClient } from "@/lib/supabase/client";

const SUBJ_COLORS: Record<string, string> = { Physics: "#0369A1", Chemistry: "#0891B2", Math: "#0E7490" };

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}

// ======= TAB 1: LEADERBOARD (mock — no leaderboard table yet) =======
const LB_DATA = [
  { rank: 1, name: "Ananya S.", score: 94, streak: 28, hours: 52, trend: "up" as const },
  { rank: 2, name: "Rohan M.", score: 91, streak: 25, hours: 49, trend: "up" as const },
  { rank: 3, name: "Priya K.", score: 88, streak: 22, hours: 46, trend: "down" as const },
  { rank: 4, name: "Vikram R.", score: 85, streak: 19, hours: 44, trend: "up" as const },
  { rank: 5, name: "Kavya D.", score: 82, streak: 17, hours: 42, trend: "same" as const },
  { rank: 6, name: "Arjun P.", score: 80, streak: 15, hours: 40, trend: "up" as const },
  { rank: 7, name: "Meera T.", score: 79, streak: 14, hours: 39, trend: "down" as const },
  { rank: 8, name: "Aditya G.", score: 78, streak: 13, hours: 38, trend: "same" as const },
];

const MEDAL_COLORS: Record<number, { color: string; bg: string }> = {
  1: { color: "#EAB308", bg: "#FFFBEB" },
  2: { color: "#94A3B8", bg: "#F8FAFC" },
  3: { color: "#D97706", bg: "#FFF7ED" },
};

function LeaderboardTab() {
  const [range, setRange] = useState("This Week");

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-lg font-bold text-text-primary">Leaderboard</h2>
        <div className="flex gap-2">
          {["This Week", "This Month", "All Time"].map((r) => (
            <button key={r} onClick={() => setRange(r)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                range === r ? "bg-accent text-white" : "bg-background text-text-secondary hover:bg-border/50"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-accent/5 border border-accent/20 rounded-xl p-4 flex items-center gap-4 animate-fade-in">
        <span className="text-2xl font-bold font-mono text-accent">#47</span>
        <div className="flex items-center gap-3 flex-1">
          <div className="w-9 h-9 rounded-full bg-accent flex items-center justify-center text-sm font-bold text-white">S</div>
          <div>
            <div className="text-sm font-semibold text-text-primary">You</div>
            <div className="text-xs text-text-secondary">Top 15%</div>
          </div>
        </div>
        <span className="text-xs font-medium bg-accent/10 text-accent px-3 py-1 rounded-full">Top 15%</span>
      </div>

      <div className="bg-surface rounded-xl border border-border overflow-hidden">
        <div className="hidden md:grid grid-cols-[60px_1fr_100px_80px_80px_60px] px-4 py-2.5 text-xs font-medium text-text-secondary border-b border-border">
          <span>Rank</span><span>Student</span><span className="text-center">Consistency</span>
          <span className="text-center">Streak</span><span className="text-center">Hours</span><span className="text-center">Trend</span>
        </div>
        {LB_DATA.map((row, i) => {
          const medal = MEDAL_COLORS[row.rank];
          return (
            <div key={row.rank}
              className="grid grid-cols-[60px_1fr_100px_80px_80px_60px] items-center px-4 py-3 border-b border-border/50 last:border-0 animate-fade-in"
              style={{ animationDelay: `${i * 30}ms`, background: medal?.bg || (i % 2 ? "#F8FDFF" : "white"), borderLeftWidth: medal ? 3 : 0, borderLeftColor: medal?.color || "transparent" }}
            >
              <span className="flex items-center gap-1.5">
                <span className="text-sm font-bold font-mono text-text-primary">{row.rank}</span>
                {medal && <Trophy size={14} style={{ color: medal.color }} />}
              </span>
              <span className="flex items-center gap-2 text-sm text-text-primary">
                <span className="w-7 h-7 rounded-full bg-border flex items-center justify-center text-xs font-medium">{row.name[0]}</span>
                {row.name}
              </span>
              <span className="text-center">
                <div className="flex items-center gap-1.5 justify-center">
                  <div className="w-16 h-1.5 bg-border rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${row.score}%` }} />
                  </div>
                  <span className="text-xs font-mono text-text-primary">{row.score}</span>
                </div>
              </span>
              <span className="text-center text-xs text-text-primary flex items-center justify-center gap-1">
                <Flame size={13} className="text-warning" /> {row.streak}d
              </span>
              <span className="text-center text-xs font-mono text-text-primary">{row.hours}h</span>
              <span className="flex justify-center">
                {row.trend === "up" && <TrendingUp size={14} className="text-success" />}
                {row.trend === "down" && <TrendingDown size={14} className="text-danger" />}
                {row.trend === "same" && <Minus size={14} className="text-text-secondary" />}
              </span>
            </div>
          );
        })}
      </div>
      <p className="text-[10px] text-text-secondary text-center">Rankings update every Monday at 6 AM. Only first name + last initial shown.</p>
    </div>
  );
}

// ======= TAB 2: DOUBT THREADS (wired to Supabase) =======
interface DoubtRow {
  id: string;
  title: string;
  subject: string;
  chapter: string | null;
  author_name: string;
  answer_count: number;
  status: string;
  created_at: string;
}

function DoubtsTab() {
  const supabase = createClient();
  const [filter, setFilter] = useState("All");
  const [modal, setModal] = useState(false);
  const [voted, setVoted] = useState<Record<string, boolean>>({});
  const [doubts, setDoubts] = useState<DoubtRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [formTitle, setFormTitle] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formChapter, setFormChapter] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [posting, setPosting] = useState(false);

  const fetchDoubts = async () => {
    const { data } = await supabase
      .from("doubts")
      .select("id, title, subject, chapter, status, created_at, user_id, profiles!doubts_user_id_fkey(full_name), doubt_answers(count)")
      .order("created_at", { ascending: false })
      .limit(20);

    if (data) {
      setDoubts(data.map((d: Record<string, unknown>) => ({
        id: d.id as string,
        title: d.title as string,
        subject: d.subject as string,
        chapter: d.chapter as string | null,
        author_name: ((d.profiles as Record<string, unknown>)?.full_name as string) || "Anonymous",
        answer_count: ((d.doubt_answers as Array<{ count: number }>)?.[0]?.count) || 0,
        status: d.status as string,
        created_at: d.created_at as string,
      })));
    }
    setLoading(false);
  };

  useEffect(() => { fetchDoubts(); }, []);

  const handlePost = async () => {
    if (!formTitle.trim() || !formSubject) return;
    setPosting(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase.from("doubts").insert({
        user_id: user.id,
        title: formTitle.trim(),
        subject: formSubject,
        chapter: formChapter || null,
        description: formDesc || null,
        status: "active",
      });
      setFormTitle(""); setFormSubject(""); setFormChapter(""); setFormDesc("");
      setModal(false);
      fetchDoubts();
    }
    setPosting(false);
  };

  const filtered = filter === "All" ? doubts : doubts.filter((d) => d.subject === filter);
  const toggleVote = (id: string) => setVoted((v) => ({ ...v, [id]: !v[id] }));

  if (loading) {
    return <div className="flex justify-center py-12"><Loader2 size={24} className="animate-spin text-accent" /></div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-lg font-bold text-text-primary">Doubt Threads</h2>
        <button onClick={() => setModal(true)} className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors">
          Ask a Doubt
        </button>
      </div>
      <div className="flex gap-2">
        {["All", "Physics", "Chemistry", "Math"].map((f) => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === f ? "bg-accent text-white" : "bg-background text-text-secondary hover:bg-border/50"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="text-center py-8 text-sm text-text-secondary">No doubts yet. Be the first to ask!</div>
        )}
        {filtered.map((t, i) => (
          <div key={t.id} className="bg-surface rounded-xl border border-border p-4 flex gap-4 animate-fade-in" style={{ animationDelay: `${i * 50}ms` }}>
            <button onClick={() => toggleVote(t.id)} className="flex flex-col items-center gap-0.5 shrink-0">
              <ChevronUp size={16} className={voted[t.id] ? "text-accent" : "text-text-secondary"} />
              <span className={`text-xs font-mono ${voted[t.id] ? "text-accent font-bold" : "text-text-secondary"}`}>
                {voted[t.id] ? 1 : 0}
              </span>
            </button>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-text-primary">{t.title}</div>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                <span className="text-[10px] text-white font-medium px-2 py-0.5 rounded-full" style={{ background: SUBJ_COLORS[t.subject] || "#6B7280" }}>{t.subject}</span>
                {t.chapter && <span className="text-[10px] px-2 py-0.5 rounded-full bg-background text-text-secondary border border-border">{t.chapter}</span>}
              </div>
              <div className="text-[10px] text-text-secondary mt-1.5">{t.author_name} · {timeAgo(t.created_at)} · {t.answer_count} answer{t.answer_count !== 1 ? "s" : ""}</div>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <span className="text-lg font-mono font-bold text-text-primary">{t.answer_count}</span>
              {t.status === "resolved" && (
                <span className="flex items-center gap-0.5 text-[10px] text-success font-medium bg-success/10 px-2 py-0.5 rounded-full">
                  <Check size={10} /> Solved
                </span>
              )}
            </div>
          </div>
        ))}
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setModal(false)}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-text-primary">Ask a Doubt</h3>
              <button onClick={() => setModal(false)} className="p-1 text-text-secondary hover:text-text-primary"><X size={18} /></button>
            </div>
            <div className="space-y-3">
              <input placeholder="What's your doubt?" value={formTitle} onChange={(e) => setFormTitle(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
              />
              <div className="flex gap-2">
                {["Physics", "Chemistry", "Math"].map((s) => (
                  <button key={s} onClick={() => setFormSubject(formSubject === s ? "" : s)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      formSubject === s ? "border-accent bg-accent/5 text-accent" : "border-border text-text-secondary hover:border-accent/50"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <input placeholder="Chapter (optional)" value={formChapter} onChange={(e) => setFormChapter(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
              />
              <textarea rows={4} placeholder="Explain what you're stuck on…" value={formDesc} onChange={(e) => setFormDesc(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent resize-none"
              />
              <div className="flex items-center gap-2 p-3 border border-dashed border-border rounded-lg text-text-secondary">
                <Camera size={16} /><span className="text-xs">Add a photo (optional)</span>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button onClick={handlePost} disabled={posting || !formTitle.trim() || !formSubject}
                className="flex items-center gap-2 px-5 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-60"
              >
                {posting ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />} Post Doubt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ======= TAB 3: CHALLENGES (mock — no challenges table yet) =======
const CHALLENGES = [
  { id: 1, name: "7-Day Streak", desc: "Log your study every day for 7 consecutive days", icon: Flame, progress: 5, total: 7, participants: 234, rate: 41, timeLeft: "2 days", status: "active" as const },
  { id: 2, name: "DPP Machine", desc: "Solve 100 problems this week", icon: Zap, progress: 65, total: 100, participants: 189, rate: 28, timeLeft: "4 days", status: "active" as const },
  { id: 3, name: "Night Owl", desc: "Study 6+ hours for 5 consecutive days", icon: Sunrise, progress: 5, total: 5, participants: 156, rate: 52, timeLeft: "—", status: "completed" as const },
  { id: 4, name: "All-Rounder", desc: "Study all 3 subjects every day for a week", icon: Target, progress: 3, total: 7, participants: 312, rate: 19, timeLeft: "5 days", status: "active" as const },
  { id: 5, name: "Test Warrior", desc: "Take 4 tests this month", icon: ClipboardCheck, progress: 0, total: 4, participants: 278, rate: 35, timeLeft: "18 days", status: "not_joined" as const },
];

function ChallengesTab() {
  const [joined, setJoined] = useState<Record<number, boolean>>({});
  const logs = useCounter(1247, 800, 200);
  const tests = useCounter(342, 800, 300);
  const doubtsCount = useCounter(89, 800, 400);

  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-text-primary">Active Challenges</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {CHALLENGES.map((c, i) => {
          const CIcon = c.icon;
          const pct = Math.round((c.progress / c.total) * 100);
          const isJoined = joined[c.id] || c.status !== "not_joined";
          const done = c.status === "completed";
          return (
            <div key={c.id}
              className={`bg-surface rounded-xl border p-5 animate-fade-in ${done ? "border-success/30" : "border-border"}`}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className={`mb-3 ${done ? "text-success" : "text-accent"}`}><CIcon size={22} /></div>
              <div className="text-sm font-semibold text-text-primary">{c.name}</div>
              <div className="text-xs text-text-secondary mt-0.5">{c.desc}</div>
              {done ? (
                <div className="flex items-center gap-1.5 text-sm text-success font-medium mt-3"><Check size={16} /> Completed!</div>
              ) : isJoined ? (
                <div className="mt-3">
                  <div className="h-1.5 bg-border rounded-full overflow-hidden">
                    <div className="h-full bg-accent rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="text-[10px] font-mono text-text-secondary mt-1 block">{c.progress} / {c.total}</span>
                </div>
              ) : (
                <button onClick={() => setJoined((j) => ({ ...j, [c.id]: true }))}
                  className="mt-3 w-full px-4 py-2 border border-accent text-accent rounded-lg text-xs font-medium hover:bg-accent/5 transition-colors"
                >
                  Join Challenge
                </button>
              )}
              <div className="flex flex-wrap gap-x-3 gap-y-1 mt-3 text-[10px] text-text-secondary">
                <span>{c.participants} students</span>
                <span>{c.rate}% completed</span>
                {c.timeLeft !== "—" && <span className="text-warning font-semibold">{c.timeLeft} left</span>}
              </div>
            </div>
          );
        })}
      </div>
      <div className="bg-surface rounded-xl border border-border p-4 text-center animate-fade-in" style={{ animationDelay: "400ms" }}>
        <span className="text-xs text-text-secondary block mb-2">This week on Pathshala</span>
        <div className="flex justify-center gap-6 text-sm text-text-primary">
          <span><strong className="font-mono">{logs.toLocaleString()}</strong> logs filed</span>
          <span><strong className="font-mono">{tests}</strong> tests taken</span>
          <span><strong className="font-mono">{doubtsCount}</strong> doubts resolved</span>
        </div>
      </div>
    </div>
  );
}

// ======= Page =======
const TABS = [
  { id: "leaderboard", label: "Leaderboard" },
  { id: "doubts", label: "Doubt Threads" },
  { id: "challenges", label: "Challenges" },
] as const;

export default function CommunityPage() {
  const [tab, setTab] = useState<string>("leaderboard");
  const tabIdx = TABS.findIndex((t) => t.id === tab);

  return (
    <div className="space-y-5">
      <div className="relative border-b border-border">
        <div className="flex">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-5 py-3 text-sm font-medium transition-colors ${
                tab === t.id ? "text-accent" : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div
          className="absolute bottom-0 h-0.5 bg-accent transition-transform duration-200"
          style={{ width: `${100 / TABS.length}%`, transform: `translateX(${tabIdx * 100}%)` }}
        />
      </div>
      {tab === "leaderboard" && <LeaderboardTab />}
      {tab === "doubts" && <DoubtsTab />}
      {tab === "challenges" && <ChallengesTab />}
    </div>
  );
}
