"use client";

import { useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { MailCheck, AlertCircle } from "lucide-react";

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // 1. Check Blacklist first
      const blRes = await fetch("/api/auth/check-blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const bl = await blRes.json();
      if (bl.blacklisted) {
        setError(bl.reason || "This email address is blacklisted and cannot register.");
        setLoading(false);
        return;
      }

      // 2. Register with mandatory Email Verification
      const supabase = createClient();
      const { error: signUpError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { full_name: fullName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/profile`,
        },
      });

      if (signUpError) {
        setError(signUpError.message);
      } else {
        setSuccess(true);
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[75vh] bg-[#f5f7fb] py-16 px-4 grid place-items-center">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <div className="mb-6">
          <span className="eyebrow mb-3">Candidate Onboarding</span>
          <h1 className="text-2xl font-extrabold text-[var(--navy)]">
            Create your Recruitify account
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Email verification is mandatory before submitting your profile to the human verification queue.
          </p>
        </div>

        {success ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center space-y-3">
            <MailCheck className="w-10 h-10 text-emerald-600 mx-auto" />
            <h2 className="font-extrabold text-emerald-900 text-base">
              Verify your email to continue
            </h2>
            <p className="text-xs text-emerald-800 leading-relaxed">
              We have sent a verification link to <strong>{email}</strong> via Recruitify Mail.
              Click the link in your inbox, then complete your profile & upload your resume.
            </p>
            <Link href="/login" className="rc-btn rc-btn-primary w-full justify-center mt-2">
              Go to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSignup} className="space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                FULL NAME *
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Aarav Sharma"
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                EMAIL ADDRESS *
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
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                PASSWORD (MIN 6 CHARACTERS) *
              </label>
              <input
                type="password"
                required
                minLength={6}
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
              {loading ? "Creating account..." : "Sign Up & Verify Email ↗"}
            </button>

            <p className="text-xs text-center text-slate-500 pt-2">
              Already have an account?{" "}
              <Link href="/login" className="text-[var(--blue)] font-bold hover:underline">
                Login here
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
