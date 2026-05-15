"use client";

import { useState, useEffect, useCallback } from "react";
import {
  MessageCircleQuestion,
  ChevronUp,
  Check,
  X,
  Camera,
  Clock,
  Send,
  Loader2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Doubt, DoubtStatus } from "@/types/database";

const SUBJ_COLORS: Record<string, string> = {
  Physics: "#0369A1",
  Chemistry: "#0891B2",
  Math: "#0E7490",
};

// ---------------------------------------------------------------------------
// Relative time helper
// ---------------------------------------------------------------------------
function timeAgo(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diffMs = now - then;
  const seconds = Math.floor(diffMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);

  if (seconds < 60) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes !== 1 ? "s" : ""} ago`;
  if (hours < 24) return `${hours} hour${hours !== 1 ? "s" : ""} ago`;
  if (days < 7) return `${days} day${days !== 1 ? "s" : ""} ago`;
  if (weeks < 5) return `${weeks} week${weeks !== 1 ? "s" : ""} ago`;
  return `${months} month${months !== 1 ? "s" : ""} ago`;
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface DoubtRow {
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
  answer_count: number;
  author_name: string | null;
}

// ---------------------------------------------------------------------------
// Data fetching hook
// ---------------------------------------------------------------------------
function useDoubts() {
  const supabase = createClient();
  const [userId, setUserId] = useState<string | null>(null);
  const [myDoubts, setMyDoubts] = useState<DoubtRow[]>([]);
  const [communityDoubts, setCommunityDoubts] = useState<DoubtRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDoubts = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);

    // ---- My Doubts ----
    const { data: myRaw } = await supabase
      .from("doubts")
      .select("*, doubt_answers(count)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    const myParsed: DoubtRow[] = (myRaw || []).map((d: any) => ({
      id: d.id,
      user_id: d.user_id,
      subject: d.subject,
      chapter: d.chapter,
      title: d.title,
      description: d.description,
      image_url: d.image_url,
      status: d.status,
      resolved_at: d.resolved_at,
      created_at: d.created_at,
      answer_count:
        Array.isArray(d.doubt_answers) && d.doubt_answers.length > 0
          ? d.doubt_answers[0].count
          : 0,
      author_name: null,
    }));
    setMyDoubts(myParsed);

    // ---- Community Doubts (all users) ----
    const { data: communityRaw } = await supabase
      .from("doubts")
      .select("*, doubt_answers(count), profiles!doubts_user_id_fkey(full_name)")
      .order("created_at", { ascending: false });

    const communityParsed: DoubtRow[] = (communityRaw || []).map((d: any) => ({
      id: d.id,
      user_id: d.user_id,
      subject: d.subject,
      chapter: d.chapter,
      title: d.title,
      description: d.description,
      image_url: d.image_url,
      status: d.status,
      resolved_at: d.resolved_at,
      created_at: d.created_at,
      answer_count:
        Array.isArray(d.doubt_answers) && d.doubt_answers.length > 0
          ? d.doubt_answers[0].count
          : 0,
      author_name: d.profiles?.full_name ?? null,
    }));
    setCommunityDoubts(communityParsed);

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchDoubts();
  }, [fetchDoubts]);

  return { userId, myDoubts, communityDoubts, loading, refetch: fetchDoubts };
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------
function LoadingSkeleton() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="flex justify-between items-center">
        <div className="h-8 w-32 bg-surface rounded-lg" />
        <div className="h-10 w-36 bg-surface rounded-lg" />
      </div>
      <div className="h-10 w-60 bg-surface rounded-lg" />
      <div className="flex gap-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-8 w-20 bg-surface rounded-full" />
        ))}
      </div>
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="bg-surface rounded-xl border border-border p-4 h-24"
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default function DoubtsPage() {
  const { userId, myDoubts, communityDoubts, loading, refetch } = useDoubts();
  const supabase = createClient();

  const [tab, setTab] = useState<"my" | "community">("my");
  const [showForm, setShowForm] = useState(false);
  const [voted, setVoted] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState("All");

  // ---- Form state ----
  const [formTitle, setFormTitle] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formChapter, setFormChapter] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const toggleVote = (id: string) =>
    setVoted((v) => ({ ...v, [id]: !v[id] }));

  // ---- Mark as solved ----
  const markSolved = async (doubtId: string) => {
    await supabase
      .from("doubts")
      .update({ status: "resolved" as DoubtStatus, resolved_at: new Date().toISOString() })
      .eq("id", doubtId)
      .eq("user_id", userId!);
    refetch();
  };

  // ---- Post a doubt ----
  const handlePost = async () => {
    if (!formTitle.trim() || !formSubject || !userId) return;
    setSubmitting(true);

    await supabase.from("doubts").insert({
      user_id: userId,
      title: formTitle.trim(),
      subject: formSubject,
      chapter: formChapter || null,
      description: formDescription.trim() || null,
      status: "active" as DoubtStatus,
    });

    // Reset form
    setFormTitle("");
    setFormSubject("");
    setFormChapter("");
    setFormDescription("");
    setSubmitting(false);
    setShowForm(false);
    refetch();
  };

  if (loading) return <LoadingSkeleton />;

  const doubts = tab === "my" ? myDoubts : communityDoubts;
  const filtered =
    filter === "All" ? doubts : doubts.filter((d) => d.subject === filter);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-2xl font-bold text-text-primary">Doubts</h2>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors"
        >
          <MessageCircleQuestion size={16} /> Ask a Doubt
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-background rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab("my")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === "my"
              ? "bg-surface text-text-primary shadow-sm"
              : "text-text-secondary"
          }`}
        >
          My Doubts ({myDoubts.length})
        </button>
        <button
          onClick={() => setTab("community")}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            tab === "community"
              ? "bg-surface text-text-primary shadow-sm"
              : "text-text-secondary"
          }`}
        >
          Community ({communityDoubts.length})
        </button>
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {["All", "Physics", "Chemistry", "Math"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
              filter === f
                ? "bg-accent text-white"
                : "bg-background text-text-secondary hover:bg-border/50"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Doubt cards */}
      <div className="space-y-3">
        {filtered.map((d, i) => {
          const isMine = d.user_id === userId;
          const isSolved = d.status === "resolved";

          return (
            <div
              key={d.id}
              className="bg-surface rounded-xl border border-border p-4 flex gap-4 animate-fade-in"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              {/* Vote button (local toggle only) */}
              <button
                onClick={() => toggleVote(d.id)}
                className="flex flex-col items-center gap-0.5 shrink-0"
              >
                <ChevronUp
                  size={16}
                  className={
                    voted[d.id] ? "text-accent" : "text-text-secondary"
                  }
                />
                <span
                  className={`text-xs font-mono ${
                    voted[d.id]
                      ? "text-accent font-bold"
                      : "text-text-secondary"
                  }`}
                >
                  {voted[d.id] ? 1 : 0}
                </span>
              </button>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold text-text-primary">
                  {d.title}
                </div>
                <div className="flex flex-wrap gap-1.5 mt-1.5">
                  <span
                    className="text-[10px] text-white font-medium px-2 py-0.5 rounded-full"
                    style={{
                      background: SUBJ_COLORS[d.subject] || "#6B7280",
                    }}
                  >
                    {d.subject}
                  </span>
                  {d.chapter && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-background text-text-secondary border border-border">
                      {d.chapter}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-text-secondary mt-1.5 flex items-center gap-1.5">
                  <Clock size={10} />
                  {tab === "community" && d.author_name && (
                    <span>{d.author_name} &middot;</span>
                  )}
                  <span>{timeAgo(d.created_at)}</span>
                  <span>
                    &middot; {d.answer_count} answer
                    {d.answer_count !== 1 ? "s" : ""}
                  </span>
                </div>
              </div>

              {/* Right side: answer count + solved badge + mark solved */}
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span className="text-lg font-mono font-bold text-text-primary">
                  {d.answer_count}
                </span>
                {isSolved && (
                  <span className="flex items-center gap-0.5 text-[10px] text-success font-medium bg-success/10 px-2 py-0.5 rounded-full">
                    <Check size={10} /> Solved
                  </span>
                )}
                {!isSolved && isMine && (
                  <button
                    onClick={() => markSolved(d.id)}
                    className="flex items-center gap-0.5 text-[10px] text-text-secondary font-medium hover:text-success bg-background px-2 py-0.5 rounded-full border border-border hover:border-success/50 transition-colors"
                  >
                    <Check size={10} /> Mark solved
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="text-center py-8 text-sm text-text-secondary">
            No doubts found for this filter.
          </div>
        )}
      </div>

      {/* New doubt modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setShowForm(false)}
        >
          <div
            className="bg-surface rounded-xl border border-border p-6 w-full max-w-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-text-primary">
                Ask a Doubt
              </h3>
              <button
                onClick={() => setShowForm(false)}
                className="p-1 text-text-secondary hover:text-text-primary"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3">
              {/* Title */}
              <input
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="What's your doubt?"
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
              />

              {/* Subject pills */}
              <div className="flex gap-2">
                {["Physics", "Chemistry", "Math"].map((s) => (
                  <button
                    key={s}
                    onClick={() =>
                      setFormSubject(formSubject === s ? "" : s)
                    }
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                      formSubject === s
                        ? "border-accent bg-accent/10 text-accent"
                        : "border-border text-text-secondary hover:border-accent/50"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {/* Chapter */}
              <input
                value={formChapter}
                onChange={(e) => setFormChapter(e.target.value)}
                placeholder="Chapter (e.g. Kinematics, Chemical Bonding)"
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
              />

              {/* Description */}
              <textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                rows={4}
                placeholder="Explain what you're stuck on..."
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent resize-none"
              />

              {/* Photo placeholder */}
              <div className="flex items-center gap-2 p-3 border border-dashed border-border rounded-lg text-text-secondary">
                <Camera size={16} />
                <span className="text-xs">Add a photo (optional)</span>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                onClick={handlePost}
                disabled={submitting || !formTitle.trim() || !formSubject}
                className="flex items-center gap-2 px-5 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Send size={14} />
                )}
                {submitting ? "Posting..." : "Post Doubt"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
