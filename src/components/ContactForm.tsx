"use client";

import { useState } from "react";
import { SECTORS } from "@/types/database";

export function ContactForm() {
  const [status, setStatus] = useState<{ type: "idle" | "loading" | "success" | "error"; msg: string }>({
    type: "idle",
    msg: "",
  });

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus({ type: "loading", msg: "Sending your enquiry..." });
    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          phone: formData.get("phone"),
          type: formData.get("type"),
          sector: formData.get("sector"),
          message: formData.get("message"),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message");

      form.reset();
      setStatus({
        type: "success",
        msg: "Thank you! Your enquiry has been emailed to the Recruitify team.",
      });
    } catch (err: unknown) {
      setStatus({
        type: "error",
        msg: err instanceof Error ? err.message : "Could not send enquiry right now.",
      });
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border border-slate-200 rounded-[18px] p-7 shadow-lg shadow-slate-900/5 bg-white"
    >
      <h3 className="text-[22px] font-extrabold text-[var(--navy)] mb-1">
        Start a conversation
      </h3>
      <p className="text-xs text-slate-500 mb-6">
        Share a few details and choose how we can help.
      </p>

      <div className="grid sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-extrabold text-slate-600">YOUR NAME *</label>
          <input
            name="name"
            required
            placeholder="Full name"
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-extrabold text-slate-600">EMAIL *</label>
          <input
            name="email"
            type="email"
            required
            placeholder="you@company.com"
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-extrabold text-slate-600">PHONE NUMBER</label>
          <input
            name="phone"
            type="tel"
            placeholder="+91"
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-[11px] font-extrabold text-slate-600">I AM A… *</label>
          <select
            name="type"
            required
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)] bg-white"
          >
            <option value="">Select one</option>
            <option>Employer / Hiring manager</option>
            <option>Job seeker / Candidate</option>
            <option>Business / Consulting enquiry</option>
          </select>
        </div>
        <div className="sm:col-span-2 flex flex-col gap-1.5">
          <label className="text-[11px] font-extrabold text-slate-600">INDUSTRY</label>
          <select
            name="sector"
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)] bg-white"
          >
            <option value="">Choose an industry (optional)</option>
            {SECTORS.map((s) => (
              <option key={s}>{s}</option>
            ))}
            <option>Other</option>
          </select>
        </div>
        <div className="sm:col-span-2 flex flex-col gap-1.5">
          <label className="text-[11px] font-extrabold text-slate-600">HOW CAN WE HELP?</label>
          <textarea
            name="message"
            rows={4}
            placeholder="Tell us about the role, hiring need or opportunity you have in mind…"
            className="border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)] resize-y"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={status.type === "loading"}
            className="rc-btn rc-btn-primary w-full justify-center"
          >
            {status.type === "loading" ? "Sending..." : "Send Enquiry ↗"}
          </button>
          {status.msg && (
            <p
              className={`text-xs mt-3 font-semibold ${
                status.type === "error" ? "text-red-600" : "text-emerald-700"
              }`}
            >
              {status.msg}
            </p>
          )}
        </div>
      </div>
    </form>
  );
}
