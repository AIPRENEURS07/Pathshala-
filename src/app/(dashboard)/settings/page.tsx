"use client";

import { useState, useEffect } from "react";
import {
  User,
  Target,
  Bell,
  Shield,
  Database,
  Palette,
  Camera,
  Trash2,
  Download,
  Sun,
  Moon,
  Monitor,
  Check,
  X,
  Plus,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { EXAM_TYPES } from "@/lib/constants";
import type { Profile, Goal, Subject, NotificationPrefs, GuardianLink } from "@/types/database";

// -- Toggle --
function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      onClick={() => onChange(!on)}
      role="switch"
      aria-checked={on}
      className={`relative w-11 h-6 rounded-full transition-colors ${on ? "bg-accent" : "bg-border"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
          on ? "translate-x-5" : ""
        }`}
      />
    </button>
  );
}

// -- Save Button --
function SaveBtn({ onClick, loading }: { onClick?: () => void; loading?: boolean }) {
  const [saved, setSaved] = useState(false);
  const handle = async () => {
    await onClick?.();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };
  return (
    <button onClick={handle} disabled={loading}
      className={`flex items-center gap-1.5 px-5 py-2 rounded-lg text-sm font-medium transition-all ${
        saved ? "bg-success text-white" : "bg-accent text-white hover:bg-accent-hover"
      } disabled:opacity-60`}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
      ) : saved ? (
        <><Check size={15} /> Saved!</>
      ) : (
        "Save changes"
      )}
    </button>
  );
}

// -- Section Nav --
const SECTIONS = [
  { id: "profile", label: "Profile", icon: User },
  { id: "goals", label: "Goals & Targets", icon: Target },
  { id: "notifs", label: "Notifications", icon: Bell },
  { id: "partner", label: "Accountability Partner", icon: Shield },
  { id: "data", label: "Data & Export", icon: Database },
  { id: "appearance", label: "Appearance", icon: Palette },
];

// -- Profile --
function ProfileSection({ profile, email }: { profile: Profile | null; email: string }) {
  const supabase = createClient();
  const [name, setName] = useState(profile?.full_name || "");

  useEffect(() => {
    if (profile?.full_name) setName(profile.full_name);
  }, [profile]);

  const save = async () => {
    if (!profile) return;
    await supabase.from("profiles").update({ full_name: name }).eq("id", profile.id);
  };

  return (
    <div id="profile" className="bg-surface rounded-xl border border-border p-5 animate-fade-in">
      <h3 className="text-base font-semibold text-text-primary mb-4">Profile</h3>
      <div className="flex flex-col md:flex-row gap-6">
        <div className="flex flex-col items-center gap-2">
          <div className="w-20 h-20 rounded-full bg-accent flex items-center justify-center text-2xl font-bold text-white">
            {name.charAt(0).toUpperCase() || "?"}
          </div>
          <button className="flex items-center gap-1 text-xs text-accent hover:underline">
            <Camera size={12} /> Change
          </button>
        </div>
        <div className="flex-1 space-y-3">
          <div>
            <label className="text-xs text-text-secondary block mb-1">Full name</label>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
            />
          </div>
          <div>
            <label className="text-xs text-text-secondary block mb-1">Email</label>
            <input value={email} disabled
              className="flex-1 w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-secondary"
            />
          </div>
          <div>
            <label className="text-xs text-text-secondary block mb-1">Role</label>
            <span className="inline-flex px-3 py-1 bg-accent/10 text-accent text-xs font-medium rounded-full capitalize">
              {profile?.role || "student"}
            </span>
          </div>
          <div>
            <label className="text-xs text-text-secondary block mb-1">Joined</label>
            <span className="text-sm text-text-secondary">
              {profile?.created_at ? new Date(profile.created_at).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" }) : "—"}
            </span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end"><SaveBtn onClick={save} /></div>
    </div>
  );
}

// -- Goals --
function GoalsSection({ goal, subjects: initSubjects, userId }: { goal: Goal | null; subjects: Subject[]; userId: string }) {
  const supabase = createClient();
  const [examType, setExamType] = useState(goal?.exam_type || "jee");
  const [examDate, setExamDate] = useState(goal?.exam_date || "");
  const [targetRank, setTargetRank] = useState(goal?.target_rank || "");
  const [daily, setDaily] = useState(goal?.daily_hours_target || 8);
  const [subjects, setSubjects] = useState(
    initSubjects.map((s) => ({ id: s.id, name: s.name, hours: s.target_hours_daily }))
  );

  const daysLeft = examDate
    ? Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000))
    : 0;

  const updateSubj = (i: number, field: "name" | "hours", val: string | number) => {
    setSubjects((s) => s.map((sub, idx) => (idx === i ? { ...sub, [field]: val } : sub)));
  };
  const removeSubj = (i: number) => setSubjects((s) => s.filter((_, idx) => idx !== i));
  const addSubj = () => setSubjects((s) => [...s, { id: "", name: "New Subject", hours: 1 }]);

  const save = async () => {
    if (!goal) return;

    // Update goal
    await supabase.from("goals").update({
      exam_type: examType,
      exam_date: examDate,
      target_rank: targetRank || null,
      daily_hours_target: daily,
    }).eq("id", goal.id);

    // Sync subjects: delete removed, update existing, insert new
    const existingIds = subjects.filter((s) => s.id).map((s) => s.id);
    const removedIds = initSubjects.filter((s) => !existingIds.includes(s.id)).map((s) => s.id);

    if (removedIds.length > 0) {
      await supabase.from("subjects").delete().in("id", removedIds);
    }

    for (let i = 0; i < subjects.length; i++) {
      const s = subjects[i];
      if (s.id) {
        await supabase.from("subjects").update({
          name: s.name,
          target_hours_daily: s.hours,
          sort_order: i,
        }).eq("id", s.id);
      } else {
        const { data } = await supabase.from("subjects").insert({
          user_id: userId,
          name: s.name,
          target_hours_daily: s.hours,
          sort_order: i,
          color: "#0369A1",
        }).select("id").single();
        if (data) {
          setSubjects((prev) => prev.map((sub, idx) => idx === i ? { ...sub, id: data.id } : sub));
        }
      }
    }
  };

  return (
    <div id="goals" className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "80ms" }}>
      <h3 className="text-base font-semibold text-text-primary mb-4">Goals & Targets</h3>
      <div className="space-y-4">
        <div>
          <label className="text-xs text-text-secondary block mb-1">Preparing for</label>
          <select value={examType} onChange={(e) => setExamType(e.target.value as typeof examType)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
          >
            {EXAM_TYPES.map((e) => (
              <option key={e.value} value={e.value}>{e.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="text-xs text-text-secondary block mb-1">Exam date</label>
          <div className="flex items-center gap-3">
            <input type="date" value={examDate} onChange={(e) => setExamDate(e.target.value)}
              className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
            />
            {daysLeft > 0 && <span className="text-xs font-mono text-text-secondary">{daysLeft} days</span>}
          </div>
        </div>
        <div>
          <label className="text-xs text-text-secondary block mb-1">Target rank / score</label>
          <input value={targetRank} onChange={(e) => setTargetRank(e.target.value)}
            placeholder="e.g. Under 500, 650+"
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-xs text-text-secondary">Daily study target</label>
            <span className="text-xs font-mono text-text-primary">{daily}h / day</span>
          </div>
          <input type="range" min={2} max={14} step={0.5} value={daily} onChange={(e) => setDaily(Number(e.target.value))}
            className="w-full accent-accent"
          />
          <div className="flex justify-between text-[10px] text-text-secondary mt-0.5">
            <span>2h</span><span>14h</span>
          </div>
        </div>
        <div>
          <label className="text-xs text-text-secondary block mb-2">Subjects & target hours</label>
          <div className="space-y-2">
            {subjects.map((s, i) => (
              <div key={s.id || i} className="flex items-center gap-2">
                <input value={s.name} onChange={(e) => updateSubj(i, "name", e.target.value)}
                  className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
                />
                <div className="flex items-center gap-1 bg-background border border-border rounded-lg">
                  <button onClick={() => updateSubj(i, "hours", Math.max(0.5, s.hours - 0.5))}
                    className="px-2 py-2 text-text-secondary hover:text-text-primary text-sm">−</button>
                  <span className="text-sm font-mono text-text-primary w-8 text-center">{s.hours}h</span>
                  <button onClick={() => updateSubj(i, "hours", Math.min(8, s.hours + 0.5))}
                    className="px-2 py-2 text-text-secondary hover:text-text-primary text-sm">+</button>
                </div>
                <button onClick={() => removeSubj(i)} className="p-2 text-danger/60 hover:text-danger">
                  <X size={14} />
                </button>
              </div>
            ))}
            <button onClick={addSubj} className="flex items-center gap-1.5 text-xs text-accent font-medium hover:underline">
              <Plus size={14} /> Add subject
            </button>
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end"><SaveBtn onClick={save} /></div>
    </div>
  );
}

// -- Notifications --
function NotifsSection({ prefs, userId }: { prefs: NotificationPrefs | null; userId: string }) {
  const supabase = createClient();
  const [log, setLog] = useState(prefs?.daily_reminder ?? true);
  const [test, setTest] = useState(prefs?.weekly_test_reminder ?? true);
  const [drift, setDrift] = useState(prefs?.drift_alerts ?? true);
  const [guardian, setGuardian] = useState(prefs?.guardian_reports ?? false);

  const save = async (field: string, value: boolean) => {
    await supabase.from("notification_prefs").upsert({
      user_id: userId,
      daily_reminder: field === "daily_reminder" ? value : log,
      weekly_test_reminder: field === "weekly_test_reminder" ? value : test,
      drift_alerts: field === "drift_alerts" ? value : drift,
      guardian_reports: field === "guardian_reports" ? value : guardian,
    });
  };

  const toggles = [
    { label: "Daily log reminder", desc: "Get reminded at 10 PM if you haven't logged", field: "daily_reminder", on: log, set: (v: boolean) => { setLog(v); save("daily_reminder", v); } },
    { label: "Weekly test reminder", desc: "Sunday morning reminder to take your test", field: "weekly_test_reminder", on: test, set: (v: boolean) => { setTest(v); save("weekly_test_reminder", v); } },
    { label: "Drift alerts", desc: "Get notified when you're falling behind", field: "drift_alerts", on: drift, set: (v: boolean) => { setDrift(v); save("drift_alerts", v); } },
    { label: "Guardian reports", desc: "Send daily summary to your accountability partner", field: "guardian_reports", on: guardian, set: (v: boolean) => { setGuardian(v); save("guardian_reports", v); } },
  ];

  return (
    <div id="notifs" className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "160ms" }}>
      <h3 className="text-base font-semibold text-text-primary mb-4">Notifications</h3>
      <div className="space-y-4">
        {toggles.map((t) => (
          <div key={t.label} className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-medium text-text-primary">{t.label}</div>
              <div className="text-xs text-text-secondary">{t.desc}</div>
            </div>
            <Toggle on={t.on} onChange={t.set} />
          </div>
        ))}
      </div>
    </div>
  );
}

// -- Partner --
function PartnerSection({ links, userId }: { links: GuardianLink[]; userId: string }) {
  const supabase = createClient();
  const [email, setEmail] = useState("");
  const [relationship, setRelationship] = useState<string>("parent");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const activeLink = links.find((l) => l.status === "active");

  const sendInvite = async () => {
    if (!email.trim()) return;
    setSending(true);
    const code = Array.from(crypto.getRandomValues(new Uint8Array(4)))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    await supabase.from("guardian_links").insert({
      student_id: userId,
      guardian_email: email.trim(),
      relationship,
      status: "pending",
      invite_code: code,
    });

    setSending(false);
    setSent(true);
    setEmail("");
  };

  return (
    <div id="partner" className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "240ms" }}>
      <h3 className="text-base font-semibold text-text-primary mb-4">Accountability Partner</h3>
      {activeLink ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-highlight/20 text-highlight flex items-center justify-center font-bold">
              {activeLink.guardian_email.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1">
              <div className="text-sm font-medium text-text-primary">{activeLink.guardian_email}</div>
            </div>
            <span className="text-xs bg-accent/10 text-accent px-2 py-0.5 rounded-full font-medium capitalize">
              {activeLink.relationship || "partner"}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-success">
            <span className="w-2 h-2 bg-success rounded-full" /> Connected
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {sent ? (
            <div className="text-sm text-success font-medium">Invite sent! They&apos;ll receive an email to connect.</div>
          ) : (
            <>
              <p className="text-xs text-text-secondary">No accountability partner yet</p>
              <input
                placeholder="Their email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent"
              />
              <div className="flex flex-wrap gap-2">
                {["parent", "sibling", "mentor", "teacher", "friend"].map((r) => (
                  <button key={r}
                    onClick={() => setRelationship(r)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors capitalize ${
                      relationship === r ? "border-accent bg-accent/5 text-accent" : "border-border text-text-secondary hover:border-accent/50"
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <button
                onClick={sendInvite}
                disabled={sending || !email.trim()}
                className="px-5 py-2 bg-accent text-white rounded-lg text-sm font-medium hover:bg-accent-hover transition-colors disabled:opacity-60"
              >
                {sending ? "Sending…" : "Send invite"}
              </button>
              <p className="text-[10px] text-text-secondary">They&apos;ll get read-only access to your progress.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// -- Data --
function DataSection() {
  return (
    <div id="data" className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "320ms" }}>
      <h3 className="text-base font-semibold text-text-primary mb-2">Data & Export</h3>
      <p className="text-xs text-text-secondary mb-4">Download all your logs, test scores, and analytics.</p>
      <div className="flex flex-wrap gap-3">
        <button className="flex items-center gap-2 px-4 py-2 border border-border rounded-lg text-sm text-text-primary hover:bg-background transition-colors">
          <Download size={15} /> Export as CSV
        </button>
        <button className="flex items-center gap-2 px-4 py-2 border border-border rounded-lg text-sm text-text-primary hover:bg-background transition-colors">
          <Download size={15} /> Export as PDF
        </button>
      </div>
      <p className="text-[10px] text-text-secondary italic mt-3">Your data is yours. You can export and leave anytime.</p>
      <div className="mt-5 pt-4 border-t border-danger/20">
        <h4 className="text-sm font-semibold text-danger mb-1">Danger zone</h4>
        <p className="text-xs text-text-secondary mb-3">This permanently deletes all your data. This cannot be undone.</p>
        <button className="flex items-center gap-2 px-4 py-2 bg-danger/10 text-danger border border-danger/30 rounded-lg text-sm font-medium hover:bg-danger/20 transition-colors">
          <Trash2 size={14} /> Delete account
        </button>
      </div>
    </div>
  );
}

// -- Appearance --
function AppearanceSection() {
  const [theme, setTheme] = useState("light");
  const [reduceMotion, setReduceMotion] = useState(false);

  const themes = [
    { id: "light", label: "Light", icon: Sun, preview: "#FFFFFF" },
    { id: "dark", label: "Dark", icon: Moon, preview: "#0F172A" },
    { id: "system", label: "System", icon: Monitor, preview: "split" },
  ];

  return (
    <div id="appearance" className="bg-surface rounded-xl border border-border p-5 animate-fade-in" style={{ animationDelay: "400ms" }}>
      <h3 className="text-base font-semibold text-text-primary mb-4">Appearance</h3>
      <div className="text-xs text-text-secondary mb-3">Theme</div>
      <div className="grid grid-cols-3 gap-3 mb-5">
        {themes.map((t) => {
          const TIcon = t.icon;
          return (
            <button key={t.id} onClick={() => setTheme(t.id)}
              className={`flex flex-col items-center gap-2 p-4 rounded-xl border transition-colors ${
                theme === t.id ? "border-accent bg-accent/5" : "border-border hover:border-accent/50"
              }`}
            >
              <div
                className="w-10 h-10 rounded-lg border border-border"
                style={
                  t.preview === "split"
                    ? { background: "linear-gradient(135deg, #FFFFFF 50%, #0F172A 50%)" }
                    : { background: t.preview }
                }
              />
              <TIcon size={16} className="text-text-secondary" />
              <span className="text-xs text-text-primary font-medium">{t.label}</span>
            </button>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-4">
        <div>
          <div className="text-sm font-medium text-text-primary">Disable animations</div>
          <div className="text-xs text-text-secondary">Respects your system preference by default</div>
        </div>
        <Toggle on={reduceMotion} onChange={setReduceMotion} />
      </div>
    </div>
  );
}

// -- Page --
export default function SettingsPage() {
  const supabase = createClient();
  const [activeSection, setActiveSection] = useState("profile");
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs | null>(null);
  const [guardianLinks, setGuardianLinks] = useState<GuardianLink[]>([]);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setUserId(user.id);
      setEmail(user.email || "");

      const [profileRes, goalRes, subjectsRes, notifsRes, linksRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", user.id).single(),
        supabase.from("goals").select("*").eq("user_id", user.id).limit(1).single(),
        supabase.from("subjects").select("*").eq("user_id", user.id).order("sort_order"),
        supabase.from("notification_prefs").select("*").eq("user_id", user.id).single(),
        supabase.from("guardian_links").select("*").eq("student_id", user.id),
      ]);

      setProfile(profileRes.data);
      setGoal(goalRes.data);
      setSubjects(subjectsRes.data || []);
      setNotifPrefs(notifsRes.data);
      setGuardianLinks(linksRes.data || []);
      setLoading(false);
    }

    load();
  }, [supabase]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="w-6 h-6 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col md:flex-row gap-6">
      {/* Section nav (desktop) */}
      <nav className="hidden md:block w-48 shrink-0 sticky top-8 self-start">
        <h2 className="text-lg font-bold text-text-primary mb-4">Settings</h2>
        <div className="space-y-0.5">
          {SECTIONS.map((s) => {
            const SIcon = s.icon;
            return (
              <a key={s.id} href={`#${s.id}`}
                onClick={(e) => {
                  e.preventDefault();
                  setActiveSection(s.id);
                  document.getElementById(s.id)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
                }}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                  activeSection === s.id
                    ? "bg-accent/10 text-accent font-medium"
                    : "text-text-secondary hover:text-text-primary hover:bg-background"
                }`}
              >
                <SIcon size={16} /> {s.label}
              </a>
            );
          })}
        </div>
      </nav>

      {/* Mobile title */}
      <h2 className="text-2xl font-bold text-text-primary md:hidden">Settings</h2>

      {/* Content */}
      <div className="flex-1 space-y-5">
        <ProfileSection profile={profile} email={email} />
        <GoalsSection goal={goal} subjects={subjects} userId={userId} />
        <NotifsSection prefs={notifPrefs} userId={userId} />
        <PartnerSection links={guardianLinks} userId={userId} />
        <DataSection />
        <AppearanceSection />
      </div>
    </div>
  );
}
