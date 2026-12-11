"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  SECTORS,
  LOCATIONS,
  type Profile,
  type JobApplication,
  type RejectionAppeal,
} from "@/types/database";
import { VerificationBadge } from "@/components/VerificationBadge";
import {
  Upload,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Send,
  Briefcase,
  Lock,
} from "lucide-react";

const MAX_RESUME_BYTES = 2 * 1024 * 1024; // 2 MB

interface ProfileClientProps {
  initialProfile: Profile;
  queueNumber: number | null;
  applications: JobApplication[];
  initialAppeals: RejectionAppeal[];
}

export function ProfileClient({
  initialProfile,
  queueNumber,
  applications,
  initialAppeals,
}: ProfileClientProps) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [fullName, setFullName] = useState(initialProfile.full_name || "");
  const [phone, setPhone] = useState(initialProfile.phone || "");
  const [sector, setSector] = useState(initialProfile.sector || "");
  const [jobRole, setJobRole] = useState(initialProfile.job_role || "");
  const [experienceYears, setExperienceYears] = useState(
    String(initialProfile.experience_years || 0)
  );
  const [location, setLocation] = useState(initialProfile.location || "");
  const [skillsText, setSkillsText] = useState((initialProfile.skills || []).join(", "));
  const [bio, setBio] = useState(initialProfile.bio || "");

  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Rejection appeal state
  const [appeals, setAppeals] = useState<RejectionAppeal[]>(initialAppeals);
  const [appealText, setAppealText] = useState("");
  const [sendingAppeal, setSendingAppeal] = useState(false);

  
  const userChatBoxRef = useRef<HTMLDivElement | null>(null);
  const lastUserAppealId = appeals[appeals.length - 1]?.id;

  useEffect(() => {
    requestAnimationFrame(() => {
      const el = userChatBoxRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }, [lastUserAppealId]);

  // Live Realtime updates for rejection appeal 

  // Live Appeal Messages + Live Profile Status Sync
  useEffect(() => {
    const supabase = createClient();
    let active = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function setupRealtime() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.access_token) {
        supabase.realtime.setAuth(session.access_token);
      }

      if (!active) return;

      channel = supabase
        .channel(`appeals-user-${profile.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "rejection_appeals",
            filter: `user_id=eq.${profile.id}`,
          },
          (payload) => {
            const incoming = payload.new as RejectionAppeal;
            setAppeals((prev) =>
              prev.some((x) => x.id === incoming.id) ? prev : [...prev, incoming]
            );
          }
        )
        .subscribe();
    }

    setupRealtime();

    const syncLive = async () => {
      // 1. Sync latest appeal messages
      if (profile.verification_status === "rejected") {
        const { data: latestAppeals } = await supabase
          .from("rejection_appeals")
          .select("*")
          .eq("user_id", profile.id)
          .order("created_at", { ascending: true });
        if (active && latestAppeals) {
          setAppeals(latestAppeals as RejectionAppeal[]);
        }
      }

      // 2. Sync live profile status (Verified / Rejected / Messaging Blocked)
      const { data: latestProfile } = await supabase
        .from("profiles")
        .select("verification_status, rejection_reason, is_messaging_blocked")
        .eq("id", profile.id)
        .single();

      if (active && latestProfile) {
        setProfile((prev) => ({
          ...prev,
          verification_status: latestProfile.verification_status,
          rejection_reason: latestProfile.rejection_reason,
          is_messaging_blocked: latestProfile.is_messaging_blocked,
        }));
      }
    };

    const timer = setInterval(syncLive, 2500);

    return () => {
      active = false;
      clearInterval(timer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [profile.id, profile.verification_status]);


  

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);

    if (!profile.resume_path && !resumeFile) {
      setMsg({
        type: "err",
        text: "Please upload your resume (PDF, max 2 MB) to enter the verification queue.",
      });
      return;
    }

    if (resumeFile) {
      if (resumeFile.type !== "application/pdf") {
        setMsg({ type: "err", text: "Only PDF files are allowed for resumes." });
        return;
      }
      if (resumeFile.size > MAX_RESUME_BYTES) {
        setMsg({ type: "err", text: "Resume size must be 2 MB or smaller." });
        return;
      }
    }

    setSaving(true);
    try {
      const supabase = createClient();
      let resume_path = profile.resume_path;
      let resume_filename = profile.resume_filename;

      if (resumeFile) {
        const cleanFileName = resumeFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${profile.id}/resume_${Date.now()}_${cleanFileName}`;
        const { error: uploadErr } = await supabase.storage
          .from("resumes")
          .upload(path, resumeFile, { upsert: true, contentType: "application/pdf" });

        if (uploadErr) throw new Error(uploadErr.message);
        resume_path = path;
        resume_filename = resumeFile.name;
      }

      const skills = skillsText
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      const { data: updated, error: updateErr } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim(),
          sector,
          job_role: jobRole.trim(),
          experience_years: Number(experienceYears) || 0,
          location,
          skills,
          bio: bio.trim(),
          resume_path,
          resume_filename,
          profile_completed: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id)
        .select("*")
        .single();

      if (updateErr) throw new Error(updateErr.message);
      setProfile(updated as Profile);
      setResumeFile(null);
      setMsg({
        type: "ok",
        text:
          updated.verification_status === "verified"
            ? "Profile updated successfully!"
            : "Profile saved & submitted to the Human Verification Queue! Admin has been notified.",
      });
      router.refresh();
    } catch (err: unknown) {
      setMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not save profile.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadOwnResume() {
    if (!profile.resume_path) return;
    const supabase = createClient();
    const { data } = await supabase.storage
      .from("resumes")
      .createSignedUrl(profile.resume_path, 60);
    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function handleSendAppeal(e: React.FormEvent) {
    e.preventDefault();
    if (!appealText.trim() || profile.is_messaging_blocked) return;
    setSendingAppeal(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("rejection_appeals")
        .insert({
          user_id: profile.id,
          sender_role: "user",
          message: appealText.trim(),
        })
        .select("*")
        .single();

      if (error) throw new Error(error.message);
      setAppeals((prev) => [...prev, data as RejectionAppeal]);
      setAppealText("");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Unable to send message.");
    } finally {
      setSendingAppeal(false);
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8 w-full min-w-0">
      {/* STATUS BANNER */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm w-full min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[var(--navy)] break-words">
              {profile.full_name || "Complete Your Candidate Profile"}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5 break-all">{profile.email}</p>
          </div>
          <VerificationBadge
            status={profile.verification_status}
            queueNumber={profile.profile_completed ? queueNumber : null}
          />
        </div>

        {/* Status Explanations */}
        {!profile.profile_completed && profile.verification_status === "pending" && (
          <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>Action required:</strong> Fill out all details below and upload your PDF resume (max 2 MB) to enter the verification queue.
          </div>
        )}

        {profile.profile_completed && profile.verification_status === "pending" && (
          <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
            Your profile is in the human verification queue
            {queueNumber ? ` at Queue Position #${queueNumber}` : ""}. While pending, you can browse jobs,
            but <strong>Apply Now</strong> and <strong>Create Post</strong> unlock once Admin grants your Blue Tick.
          </div>
        )}

        {profile.verification_status === "verified" && (
          <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900 flex items-start sm:items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>Blue Tick Active!</strong> You can now apply for jobs matching your profile and publish posts to the Recruitify community.
            </span>
          </div>
        )}

        {/* REJECTED ALERT + APPEAL BOX */}
        {profile.verification_status === "rejected" && (
          <div className="mt-5 p-3.5 sm:p-5 rounded-xl bg-red-50 border border-red-200 space-y-4 w-full min-w-0">
            <div className="flex items-start gap-2.5 text-red-800">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm">Verification Rejected</h3>
                <p className="text-xs mt-1 break-words">
                  <strong>Admin Reason:</strong>{" "}
                  {profile.rejection_reason || "Your profile did not meet verification requirements."}
                </p>
              </div>
            </div>

            <div className="bg-white border border-red-100 rounded-xl p-3.5 sm:p-4 space-y-3 w-full min-w-0">
              <h4 className="text-xs font-extrabold text-slate-700">
                Question why your profile was rejected
              </h4>

              
                {appeals.length > 0 && (
                <div
                  ref={userChatBoxRef}
                  className="space-y-2 max-h-56 overflow-y-auto pr-1 scroll-smooth"
                >
                  {appeals.map((a) => (
                    <div
                      key={a.id}
                      className={`p-3 rounded-lg text-xs break-words ${
                        a.sender_role === "admin"
                          ? "bg-blue-50 text-blue-900 border border-blue-100"
                          : "bg-slate-50 text-slate-800 border border-slate-200"
                      }`}
                    >
                      <span className="font-extrabold block mb-0.5">
                        {a.sender_role === "admin" ? "Recruitify Admin" : "You"}
                      </span>
                      <p>{a.message}</p>
                    </div>
                  ))}
                </div>
              )}
              

              {profile.is_messaging_blocked ? (
                <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 p-3 rounded-lg">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>Admin has disabled appeal messaging for your account.</span>
                </div>
              ) : (
                <form onSubmit={handleSendAppeal} className="flex items-center gap-2 w-full min-w-0">
                  <input
                    type="text"
                    value={appealText}
                    onChange={(e) => setAppealText(e.target.value)}
                    placeholder="Ask Admin why..."
                    className="min-w-0 flex-1 w-full border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none focus:border-[var(--blue)]"
                  />
                  <button
                    type="submit"
                    disabled={sendingAppeal || !appealText.trim()}
                    className="rc-btn rc-btn-dark !py-2 !px-3.5 !text-xs shrink-0"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>

      {/* GRID: PROFILE FORM + MY APPLICATIONS */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-6 items-start w-full min-w-0">
        {/* PROFILE FORM */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm space-y-5 w-full min-w-0"
        >
          <h2 className="text-lg font-extrabold text-[var(--navy)]">
            Candidate Details & Resume
          </h2>

          {msg && (
            <div
              className={`p-3.5 rounded-xl text-xs font-semibold ${
                msg.type === "ok"
                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {msg.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full min-w-0">
            <div className="min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                FULL NAME *
              </label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                PHONE NUMBER *
              </label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                PRIMARY SECTOR / INDUSTRY *
              </label>
              <select
                required
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm bg-white outline-none focus:border-[var(--blue)]"
              >
                <option value="">Select your sector</option>
                {SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                TARGET JOB ROLE / TITLE *
              </label>
              <input
                required
                value={jobRole}
                onChange={(e) => setJobRole(e.target.value)}
                placeholder="e.g., Full-Stack Developer, Sales Manager"
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                EXPERIENCE (YEARS) *
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="50"
                required
                value={experienceYears}
                onChange={(e) => setExperienceYears(e.target.value)}
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>

            <div className="min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                PREFERRED LOCATION *
              </label>
              <select
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm bg-white outline-none focus:border-[var(--blue)]"
              >
                <option value="">Select location</option>
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                KEY SKILLS (COMMA SEPARATED)
              </label>
              <input
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="e.g., React, Node.js, Sales Strategy, Operations"
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>

            <div className="sm:col-span-2 min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                SHORT BIO / SUMMARY
              </label>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Briefly describe your background and career goals..."
                className="w-full min-w-0 border border-slate-200 rounded-lg px-3 py-2.5 text-sm outline-none focus:border-[var(--blue)]"
              />
            </div>

            <div className="sm:col-span-2 min-w-0">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                UPLOAD RESUME (PDF ONLY · MAX 2 MB) *
              </label>
              <div className="border border-dashed border-slate-300 rounded-xl p-3.5 sm:p-4 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full min-w-0">
                <div className="flex items-center gap-2.5 text-xs text-slate-600 min-w-0 flex-1">
                  <Upload className="w-4 h-4 text-[var(--blue)] shrink-0" />
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      if (f && f.size > MAX_RESUME_BYTES) {
                        alert("File exceeds 2 MB limit! Please upload a smaller PDF.");
                        e.target.value = "";
                        return;
                      }
                      setResumeFile(f);
                    }}
                    className="w-full min-w-0 text-xs file:mr-2.5 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-[var(--blue)] file:font-bold"
                  />
                </div>
                {profile.resume_path && (
                  <button
                    type="button"
                    onClick={handleDownloadOwnResume}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--blue)] hover:underline shrink-0"
                  >
                    <FileText className="w-4 h-4" />
                    View Current CV
                  </button>
                )}
              </div>
              {profile.resume_filename && (
                <p className="text-[11px] text-slate-500 mt-1 break-all">
                  Uploaded file: {profile.resume_filename}
                </p>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="rc-btn rc-btn-primary w-full justify-center !py-3"
          >
            {saving
              ? "Saving Profile..."
              : profile.profile_completed
              ? "Update Profile"
              : "Submit Profile for Human Verification ↗"}
          </button>
        </form>

        {/* MY APPLICATIONS STATUS TRACKER */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-sm w-full min-w-0">
          <div className="flex items-center gap-2 mb-4">
            <Briefcase className="w-5 h-5 text-[var(--blue)] shrink-0" />
            <h2 className="text-lg font-extrabold text-[var(--navy)]">
              My Job Applications ({applications.length})
            </h2>
          </div>

          {applications.length === 0 ? (
            <p className="text-xs text-slate-500 bg-slate-50 p-4 rounded-xl border border-dashed border-slate-200">
              You have not applied to any jobs yet. Once your profile is Blue-Tick verified,
              head to the Jobs tab to apply.
            </p>
          ) : (
            <div className="space-y-3">
              {applications.map((app) => (
                <div
                  key={app.id}
                  className="p-3.5 sm:p-4 rounded-xl border border-slate-200 bg-[#fafbfd]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-[var(--navy)] break-words">
                        {app.jobs?.title || "Job Listing"}
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {app.jobs?.sector} · {app.jobs?.location}
                      </p>
                    </div>
                    <span
                      className={`text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full shrink-0 ${
                        app.status === "shortlisted"
                          ? "bg-emerald-100 text-emerald-800"
                          : app.status === "rejected"
                          ? "bg-red-100 text-red-700"
                          : "bg-blue-50 text-blue-700"
                      }`}
                    >
                      {app.status === "shortlisted"
                        ? "✓ Shortlisted"
                        : app.status === "rejected"
                        ? "✕ Rejected"
                        : "Applied"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Applied on {new Date(app.applied_at).toLocaleDateString("en-IN")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}