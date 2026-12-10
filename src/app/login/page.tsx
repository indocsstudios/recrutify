"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AlertCircle } from "lucide-react";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/profile";
  const urlError = searchParams.get("error") || "";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(urlError);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // 1. Check Blacklist
      const blRes = await fetch("/api/auth/check-blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const bl = await blRes.json();
      if (bl.blacklisted) {
        setError(bl.reason || "Your account email has been blacklisted by Admin.");
        setLoading(false);
        return;
      }

      // 2. Sign in via Supabase
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });

      if (signInError) {
        setError(signInError.message);
        setLoading(false);
        return;
      }

      if (data.user && !data.user.email_confirmed_at) {
        await supabase.auth.signOut();
        setError("Please verify your email address from your inbox before logging in.");
        setLoading(false);
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Unable to sign in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[75vh] bg-[#f5f7fb] py-16 px-4 grid place-items-center">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <div className="mb-6">
          <span className="eyebrow mb-3">Welcome Back</span>
          <h1 className="text-2xl font-extrabold text-[var(--navy)]">
            Sign in to Recruitify
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Check your verification queue status, apply to jobs, or manage listings.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
              EMAIL ADDRESS
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="text-[11px] font-extrabold text-slate-600">
                PASSWORD
              </label>
              <Link
                href="/reset-password"
                className="text-[11px] font-bold text-[var(--blue)] hover:underline"
              >
                Forgot password? (OTP Reset)
              </Link>
            </div>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="rc-btn rc-btn-primary w-full justify-center !py-3"
          >
            {loading ? "Signing in..." : "Login ↗"}
          </button>

          <p className="text-xs text-center text-slate-500 pt-2">
            New to Recruitify?{" "}
            <Link href="/signup" className="text-[var(--blue)] font-bold hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-slate-500">Loading...</div>}>
      <LoginFormInner />
    </Suspense>
  );
}
