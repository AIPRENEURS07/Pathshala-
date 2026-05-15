"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Mail, Lock, ArrowRight, Eye, EyeOff, AlertCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { BRAND_NAME } from "@/lib/constants";

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!email.trim()) return setError("Email is required");
    if (!password || password.length < 6) return setError("Password must be at least 6 characters");

    setLoading(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    router.push("/dashboard");
  };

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
            The accountability layer<br />
            for your exam prep.
          </h2>
          <p className="text-sm text-white/60 mt-4 leading-relaxed max-w-[320px]">
            Log daily hours. Track test scores. Get drift alerts. Keep your
            guardian in the loop — all in <span className="font-mono text-highlight">3 taps</span>.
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
              <Link href="/login" className="text-center pb-3 text-sm font-semibold text-accent">
                Log in
              </Link>
              <Link href="/signup" className="text-center pb-3 text-sm font-semibold text-text-secondary hover:text-text-primary transition-colors">
                Sign up
              </Link>
              <div className="absolute bottom-0 left-0 w-1/2 h-0.5 bg-accent rounded-full" />
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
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
                  <>Log in <ArrowRight size={16} /></>
                )}
              </button>
            </form>

            <p className="text-center text-xs text-text-secondary mt-6">
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="text-accent font-semibold hover:underline">Sign up</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
