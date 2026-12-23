"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { KeyRound, CheckCircle2, AlertCircle } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [step, setStep] = useState<"email" | "otp" | "done">("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError("");
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();

      // 1. Pehle database mein check karo ki email registered hai ya nahi
      const checkRes = await fetch("/api/auth/check-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      });
      const checkData = await checkRes.json();

      if (checkData.blacklisted) {
        setError(checkData.reason || "This email address has been blacklisted.");
        setLoading(false);
        return;
      }

      if (!checkData.exists) {
        setError("No account found with this email address. Please sign up first.");
        setLoading(false);
        return;
      }

      // 2. Sirf registered email par hi OTP bhejo
      const supabase = createClient();
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        cleanEmail
      );
      if (resetErr) {
        setError(resetErr.message);
      } else {
        setStep("otp");
      }
    } catch {
      setError("Failed to send OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyAndUpdate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createClient();
      const { error: verifyErr } = await supabase.auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: otp.trim(),
        type: "recovery",
      });

      if (verifyErr) {
        setError(verifyErr.message || "Invalid or expired OTP code.");
        setLoading(false);
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        setError(updateErr.message);
        setLoading(false);
        return;
      }

      setStep("done");
      setTimeout(() => router.push("/profile"), 2000);
    } catch {
      setError("Could not update password. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[75vh] bg-[#f5f7fb] py-16 px-4 grid place-items-center">
      <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 shadow-sm">
        <div className="mb-6">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-[var(--blue)] grid place-items-center mb-3">
            <KeyRound className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--navy)]">
            Reset Password via OTP
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {step === "email"
              ? "Enter your registered email address to receive a 6-digit verification OTP."
              : step === "otp"
              ? `Enter the 6-digit OTP sent to ${email} and choose a new password.`
              : "Password updated successfully!"}
          </p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3 rounded-xl flex items-start gap-2 mb-4">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {step === "email" && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                REGISTERED EMAIL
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
            <button
              type="submit"
              disabled={loading}
              className="rc-btn rc-btn-primary w-full justify-center !py-3"
            >
              {loading ? "Sending OTP..." : "Send 6-Digit OTP ↗"}
            </button>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={handleVerifyAndUpdate} className="space-y-4">
            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                6-DIGIT EMAIL OTP *
              </label>
              <input
                type="text"
                required
                maxLength={8}
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="123456"
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-center text-lg font-extrabold tracking-[0.35em] outline-none focus:border-[var(--blue)]"
              />
            </div>
            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                NEW PASSWORD (MIN 6 CHARS) *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="rc-btn rc-btn-primary w-full justify-center !py-3"
            >
              {loading ? "Verifying OTP..." : "Verify OTP & Reset Password"}
            </button>
            <button
              type="button"
              onClick={() => setStep("email")}
              className="text-xs text-slate-500 hover:underline w-full text-center"
            >
              ← Use a different email
            </button>
          </form>
        )}

        {step === "done" && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center space-y-2">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold text-emerald-900">
              Your password has been updated!
            </p>
            <p className="text-xs text-emerald-700">Redirecting to your profile...</p>
          </div>
        )}

        <p className="text-xs text-center text-slate-500 mt-5">
          Remembered your password?{" "}
          <Link href="/login" className="text-[var(--blue)] font-bold hover:underline">
            Back to Login
          </Link>
        </p>
      </div>
    </div>
  );
}
