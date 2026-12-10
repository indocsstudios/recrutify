"use client";

import { BadgeCheck, Clock, AlertTriangle } from "lucide-react";

interface VerificationBadgeProps {
  status: "pending" | "verified" | "rejected";
  queueNumber?: number | null;
  size?: "sm" | "md";
}

export function VerificationBadge({
  status,
  queueNumber,
  size = "md",
}: VerificationBadgeProps) {
  const textClass = size === "sm" ? "text-xs px-2.5 py-1" : "text-xs px-3 py-1.5";

  if (status === "verified") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold ${textClass}`}
        title="100% Human Verified by Recruitify"
      >
        <BadgeCheck className={size === "sm" ? "w-3.5 h-3.5 fill-blue-600 text-white" : "w-4 h-4 fill-blue-600 text-white"} />
        Verified Profile
      </span>
    );
  }

  if (status === "rejected") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full bg-red-50 text-red-700 border border-red-200 font-bold ${textClass}`}
      >
        <AlertTriangle className={size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4"} />
        Verification Rejected
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-slate-100 text-slate-600 border border-slate-300 font-bold ${textClass}`}
      title="Your profile is in the human verification queue"
    >
      <BadgeCheck className={size === "sm" ? "w-3.5 h-3.5 text-slate-400" : "w-4 h-4 text-slate-400"} />
      <span>Pending Verification</span>
      {queueNumber ? (
        <span className="inline-flex items-center gap-1 ml-1 px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[11px]">
          <Clock className="w-3 h-3" />
          Queue #{queueNumber}
        </span>
      ) : null}
    </span>
  );
}
