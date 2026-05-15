"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, User, ArrowRight, Eye, EyeOff, AlertCircle, GraduationCap, Shield } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BRAND_NAME } from "@/lib/constants";

const ROLES = [
  { value: "student", label: "Student", desc: "I'm preparing for an exam", icon: GraduationCap },
  { value: "guardian", label: "Parent / Guardian", desc: "I'm tracking my child's progress", icon: Shield },
] as const;

function getPasswordStrength(pw: string) {
  if (pw.length < 6) return { score: 0, label: "Too short", color: "bg-border" };
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  const levels = [
    { label: "Weak", color: "bg-danger" },
    { label: "Fair", color: "bg-warning" },
    { label: "Strong", color: "bg-success" },
    { label: "Excellent", color: "bg-success" },
  ];
  return { score: score + 1, ...levels[Math.min(score, 3)] };
}

export default function SignupPage() {
  const router = useRouter();
  const supabase = createClient();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"student" | "guardian">("student");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const strength = getPasswordStrength(password);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!name.trim()) return setError("Full name is required");
    if (!email.trim()) return setError("Email is required");
    if (strength.score < 2) return setError("Password is too weak");

    setLoading(true);
    const { error: authError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim(), role },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    setSuccess(true);
    setLoading(false);
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background px-4">
        <div className="bg-surface rounded-2xl border border-border shadow-sm p-10 max-w-md w-full text-center animate-fade-in">
          <div className="w-16 h-16 bg-success/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-text-primary mb-2">Check your email</h2>
          <p className="text-sm text-text-secondary mb-6">
            We sent a confirmation link to <strong className="text-text-primary">{email}</strong>. Click the link to activate your account.
          </p>
          <Link href="/login" className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg text-sm font-semibold hover:bg-accent-hover transition-colors">
            Back to Login <ArrowRight size={16} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex">
      {/* Left — Brand panel */}
      <div className="hidden lg:flex lg:w-[440px] bg-sidebar text-white flex-col justify-between p-10">
        <div>
          <div className="flex items-center gap-2.5 mb-12">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-b from-highlight to-accent flex items-center justify-center shadow-md">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20 L12 4 L20 20" /><path d="M8 14 L16 14" />
              </svg>
            </div>
            <span className="text-xs font-bold uppercase tracking-[0.15em] text-white/80">{BRAND_NAME}</span>
          </div>
          <h2 className="text-3xl font-extrabold leading-tight tracking-tight">
            Start your<br />exam journey today.
          </h2>
          <p className="text-sm text-white/60 mt-4 leading-relaxed max-w-[320px]">
            Join students who track every hour, every test, every improvement.
            Your guardian stays informed — <span className="font-mono text-highlight">zero micromanagement</span>.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Daily log", val: "3 taps" },
            { label: "Mock scores", val: "tracked" },
            { label: "Parents", val: "opt-in" },
          ].map((s) => (
            <div key={s.label} className="bg-white/5 border border-white/10 rounded-lg p-3">
              <span className="text-[10px] text-white/50 uppercase tracking-wider block">{s.label}</span>
              <span className="text-sm font-mono font-bold mt-1 block">{s.val}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right — Form */}
      <div className="flex-1 flex items-center justify-center bg-background px-4 py-8">
        <div className="w-full max-w-[440px]">
          <div className="bg-surface rounded-2xl border border-border shadow-sm p-8 md:p-10 animate-fade-in">
            {/* Tabs */}
            <div className="grid grid-cols-2 mb-8 relative">
              <Link href="/login" className="text-center pb-3 text-sm font-semibold text-text-secondary hover:text-text-primary transition-colors">
                Log in
              </Link>
              <Link href="/signup" className="text-center pb-3 text-sm font-semibold text-accent">
                Sign up
              </Link>
              <div className="absolute bottom-0 right-0 w-1/2 h-0.5 bg-accent rounded-full" />
            </div>

            <form onSubmit={handleSignup} className="space-y-4">
              {/* Name */}
              <div>
                <label className="text-xs font-semibold text-text-primary uppercase tracking-wide block mb-1.5">Full name</label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => { setName(e.target.value); setError(""); }}
                    placeholder="Saksham Sharma"
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="text-xs font-semibold text-text-primary uppercase tracking-wide block mb-1.5">Email</label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(""); }}
                    placeholder="you@email.com"
                    className="w-full pl-10 pr-4 py-3 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label className="text-xs font-semibold text-text-primary uppercase tracking-wide block mb-1.5">Password</label>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-secondary" />
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); setError(""); }}
                    placeholder="Min 6 characters"
                    className="w-full pl-10 pr-10 py-3 bg-background border border-border rounded-lg text-sm text-text-primary focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all"
                  />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary">
                    {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {/* Strength indicator */}
                {password.length > 0 && (
                  <div className="mt-2">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className={`h-1 flex-1 rounded-full ${i <= strength.score ? strength.color : "bg-border"}`} />
                      ))}
                    </div>
                    <span className="text-[10px] text-text-secondary mt-1 block">{strength.label}</span>
                  </div>
                )}
              </div>

              {/* Role selection */}
              <div>
                <label className="text-xs font-semibold text-text-primary uppercase tracking-wide block mb-2">I am a</label>
                <div className="grid grid-cols-2 gap-3">
                  {ROLES.map((r) => {
                    const Icon = r.icon;
                    const active = role === r.value;
                    return (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => setRole(r.value)}
                        className={`flex flex-col items-start gap-1.5 p-3.5 rounded-xl border text-left transition-all ${
                          active
                            ? "border-accent bg-accent/5"
                            : "border-border hover:border-accent/50"
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${active ? "bg-accent text-white" : "bg-background text-text-secondary"}`}>
                          <Icon size={16} />
                        </div>
                        <span className="text-sm font-semibold text-text-primary">{r.label}</span>
                        <span className="text-[11px] text-text-secondary leading-snug">{r.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-center gap-2 text-danger text-xs bg-danger/5 border border-danger/20 rounded-lg px-3 py-2">
                  <AlertCircle size={14} className="shrink-0" />
                  {error}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-3 bg-accent text-white rounded-lg text-sm font-semibold hover:bg-accent-hover active:scale-[0.98] transition-all disabled:opacity-60"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <>Create account <ArrowRight size={16} /></>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-text-secondary mt-6">
              Already have an account?{" "}
              <Link href="/login" className="text-accent font-semibold hover:underline">Log in</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
