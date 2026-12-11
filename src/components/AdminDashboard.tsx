"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import {
  SECTORS,
  LOCATIONS,
  FONT_OPTIONS,
  type Profile,
  type Job,
  type JobApplication,
  type Post,
  type AdminNotification,
  type RejectionAppeal,
  type SiteSettings,
} from "@/types/database";
import { VerificationBadge } from "@/components/VerificationBadge";
import { PostCard } from "@/components/PostCard";
import {
  Bell,
  Users,
  Briefcase,
  FileText,
  Palette,
  BadgeCheck,
  XCircle,
  Ban,
  MessageSquareOff,
  Download,
  Plus,
  RefreshCw,
  Trash2,
  Send,
  CheckCircle2,
  X,
} from "lucide-react";

interface AdminDashboardProps {
  adminProfile: Profile;
  initialProfiles: Profile[];
  initialJobs: Job[];
  initialApplications: JobApplication[];
  initialPosts: Post[];
  initialNotifications: AdminNotification[];
  initialAppeals: RejectionAppeal[];
  initialSettings: SiteSettings;
}

export function AdminDashboard({
  adminProfile,
  initialProfiles,
  initialJobs,
  initialApplications,
  initialPosts,
  initialNotifications,
  initialAppeals,
  initialSettings,
}: AdminDashboardProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"profiles" | "jobs" | "posts" | "settings">("profiles");

  // Data state
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [jobs, setJobs] = useState<Job[]>(initialJobs);
  const [applications, setApplications] = useState<JobApplication[]>(initialApplications);
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [notifications, setNotifications] = useState<AdminNotification[]>(initialNotifications);
  const [appeals, setAppeals] = useState<RejectionAppeal[]>(initialAppeals);
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);

  // Loading locks
  const [busy, setBusy] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Notification drawer
  const [showNotifs, setShowNotifs] = useState(false);

  // Profiles filter & modals
  const [profileFilter, setProfileFilter] = useState<"all" | "pending" | "verified" | "rejected">("pending");
  const [rejectModalUser, setRejectModalUser] = useState<Profile | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [appealUser, setAppealUser] = useState<Profile | null>(null);
  const [adminReply, setAdminReply] = useState("");

  // Jobs form & applicants view
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [jobTab, setJobTab] = useState<"active" | "expired">("active");
  const [renewDates, setRenewDates] = useState<Record<string, string>>({});
  const [newJob, setNewJob] = useState({
    title: "",
    company_label: "Recruitify Client",
    sector: SECTORS[0] as string,
    location: LOCATIONS[0] as string,
    job_type: "Full-time",
    salary_range: "",
    tags: "",
    description: "",
    expires_at: "",
  });

  // Admin Post modal state
  const [showAdminPostModal, setShowAdminPostModal] = useState(false);
  const [adminPostContent, setAdminPostContent] = useState("");
  const [adminPostImage, setAdminPostImage] = useState<File | null>(null);

  // Realtime subscription for live Admin Notifications & Appeal Messages
  const adminAppealEndRef = useRef<HTMLDivElement | null>(null);

  // 1. Live Admin Notifications + Realtime with Auth Token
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
        .channel("admin-notifications-live")
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "admin_notifications" },
          (payload) => {
            const incoming = payload.new as AdminNotification;
            setNotifications((prev) =>
              prev.some((x) => x.id === incoming.id) ? prev : [incoming, ...prev]
            );
          }
        )
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "rejection_appeals" },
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

    // Background fallback sync for notifications every 6s
    const notifTimer = setInterval(async () => {
      const { data } = await supabase
        .from("admin_notifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(40);
      if (active && data) setNotifications(data as AdminNotification[]);
    }, 6000);

    return () => {
      active = false;
      clearInterval(notifTimer);
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  // 2. Live Appeal Chat Sync (har 2.5s jab Appeals modal open ho)
  useEffect(() => {
    if (!appealUser) return;
    const supabase = createClient();
    let active = true;

    const fetchUserAppeals = async () => {
      const { data } = await supabase
        .from("rejection_appeals")
        .select("*")
        .eq("user_id", appealUser.id)
        .order("created_at", { ascending: true });

      if (active && data) {

        setAppeals((prev) => {
          const others = prev.filter((a) => a.user_id !== appealUser.id);
          return [...others, ...(data as RejectionAppeal[])];
        });
      }
    };

    fetchUserAppeals();
    const timer = setInterval(fetchUserAppeals, 2500);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [appealUser]);

  // Auto-scroll to latest message inside Admin Appeals modal
  const adminChatBoxRef = useRef<HTMLDivElement | null>(null);

  const activeUserAppeals = appealUser
    ? appeals.filter((a) => a.user_id === appealUser.id)
    : [];
  const lastAdminAppealId = activeUserAppeals[activeUserAppeals.length - 1]?.id;

  // Auto-scroll chat box to bottom jab modal khule ya naya message aaye
  useEffect(() => {
    if (!appealUser) return;
    requestAnimationFrame(() => {
      const el = adminChatBoxRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    });
  }, [appealUser, lastAdminAppealId]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  async function markAllNotificationsRead() {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      await supabase.from("admin_notifications").update({ is_read: true }).eq("is_read", false);
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } finally {
      setActionBusy(false);
    }
  }

  // ---- PROFILE ACTIONS ----
  async function viewResume(path: string | null) {
    if (!path) return alert("No resume uploaded by this user.");
    const supabase = createClient();
    const { data, error } = await supabase.storage.from("resumes").createSignedUrl(path, 120);
    if (error || !data?.signedUrl) {
      alert("Could not open resume.");
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  async function verifyUser(userId: string) {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ verification_status: "verified", rejection_reason: null })
        .eq("id", userId);
      if (error) return alert(error.message);
      setProfiles((prev) =>
        prev.map((p) =>
          p.id === userId ? { ...p, verification_status: "verified", rejection_reason: null } : p
        )
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function submitRejection(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectModalUser || !rejectReason.trim() || actionBusy) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({
          verification_status: "rejected",
          rejection_reason: rejectReason.trim(),
        })
        .eq("id", rejectModalUser.id);
      if (error) return alert(error.message);

      setProfiles((prev) =>
        prev.map((p) =>
          p.id === rejectModalUser.id
            ? { ...p, verification_status: "rejected", rejection_reason: rejectReason.trim() }
            : p
        )
      );

      // Sync UI immediately: rejected user's applications also become rejected
      setApplications((prev) =>
        prev.map((a) =>
          a.user_id === rejectModalUser.id ? { ...a, status: "rejected" } : a
        )
      );

      setRejectModalUser(null);
      setRejectReason("");
    } finally {
      setActionBusy(false);
    }
  }

  async function toggleBlockMessages(p: Profile) {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      const nextVal = !p.is_messaging_blocked;
      const { error } = await supabase
        .from("profiles")
        .update({ is_messaging_blocked: nextVal })
        .eq("id", p.id);
      if (error) return alert(error.message);
      setProfiles((prev) =>
        prev.map((x) => (x.id === p.id ? { ...x, is_messaging_blocked: nextVal } : x))
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function blacklistUser(p: Profile) {
    if (actionBusy) return;
    const reason = prompt(
      `Blacklist ${p.email}? They will never be able to sign up or log in with this email again. Enter reason:`,
      "Policy violation / invalid profile"
    );
    if (reason === null) return;
    setActionBusy(true);
    try {
      const res = await fetch("/api/admin/blacklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: p.id, email: p.email, reason }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.error || "Failed to blacklist");
      alert(`${p.email} has been blacklisted.`);
      setProfiles((prev) =>
        prev.map((x) =>
          x.id === p.id
            ? {
                ...x,
                verification_status: "rejected",
                rejection_reason: reason,
                is_messaging_blocked: true,
              }
            : x
        )
      );
      setApplications((prev) =>
        prev.map((a) => (a.user_id === p.id ? { ...a, status: "rejected" } : a))
      );
    } finally {
      setActionBusy(false);
    }
  }

  async function sendAdminAppealReply(e: React.FormEvent) {
    e.preventDefault();
    if (!appealUser || !adminReply.trim() || actionBusy) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("rejection_appeals")
        .insert({
          user_id: appealUser.id,
          sender_role: "admin",
          message: adminReply.trim(),
        })
        .select("*")
        .single();
      if (error) return alert(error.message);
      setAppeals((prev) =>
        prev.some((x) => x.id === (data as RejectionAppeal).id)
          ? prev
          : [...prev, data as RejectionAppeal]
      );
      setAdminReply("");
    } finally {
      setActionBusy(false);
    }
  }

  // ---- JOB ACTIONS ----
  async function handleCreateJob(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!newJob.expires_at) return alert("Please set an expiry date/time for this job.");
    setBusy(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("jobs")
        .insert({
          title: newJob.title.trim(),
          company_label: newJob.company_label.trim(),
          sector: newJob.sector,
          location: newJob.location,
          job_type: newJob.job_type,
          salary_range: newJob.salary_range.trim(),
          tags: newJob.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
          description: newJob.description.trim(),
          expires_at: new Date(newJob.expires_at).toISOString(),
          is_active: true,
          created_by: adminProfile.id,
        })
        .select("*")
        .single();
      if (error) throw new Error(error.message);
      setJobs((prev) => [data as Job, ...prev]);
      setNewJob({
        title: "",
        company_label: "Recruitify Client",
        sector: SECTORS[0],
        location: LOCATIONS[0],
        job_type: "Full-time",
        salary_range: "",
        tags: "",
        description: "",
        expires_at: "",
      });
      alert("Job published!");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not create job");
    } finally {
      setBusy(false);
    }
  }

  async function renewJobDate(jobId: string) {
    if (actionBusy) return;
    const newDate = renewDates[jobId];
    if (!newDate) return alert("Choose a new future expiry date first.");
    setActionBusy(true);
    try {
      const supabase = createClient();
      const iso = new Date(newDate).toISOString();
      const { error } = await supabase
        .from("jobs")
        .update({ expires_at: iso, is_active: true })
        .eq("id", jobId);
      if (error) return alert(error.message);
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, expires_at: iso, is_active: true } : j))
      );
      alert("Job renewed and is live again!");
    } finally {
      setActionBusy(false);
    }
  }

  async function updateApplicationStatus(
    appId: string,
    status: "shortlisted" | "rejected" | "applied"
  ) {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("job_applications")
        .update({ status, updated_at: new Date().toISOString() })
        .eq("id", appId);
      if (error) return alert(error.message);
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status } : a))
      );
    } finally {
      setActionBusy(false);
    }
  }

  // ---- POST ACTIONS ----
  async function moderatePost(postId: string, status: "approved" | "rejected") {
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("posts").update({ status }).eq("id", postId);
      if (error) return alert(error.message);
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, status } : p)));
    } finally {
      setActionBusy(false);
    }
  }

  async function deletePost(postId: string) {
    if (actionBusy) return;
    if (!confirm("Delete this post permanently?")) return;
    setActionBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("posts").delete().eq("id", postId);
      if (error) return alert(error.message);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    } finally {
      setActionBusy(false);
    }
  }

  async function handleAdminCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!adminPostContent.trim() || busy) return;
    setBusy(true);
    try {
      const supabase = createClient();
      let image_url: string | null = null;
      if (adminPostImage) {
        if (adminPostImage.size > 1048576) {
          throw new Error("Image must be 1 MB or smaller.");
        }
        const ext = adminPostImage.name.split(".").pop() || "jpg";
        const path = `admin/post_${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("post-images")
          .upload(path, adminPostImage, { contentType: adminPostImage.type });
        if (upErr) throw new Error(upErr.message);
        const { data: pub } = supabase.storage.from("post-images").getPublicUrl(path);
        image_url = pub.publicUrl;
      }

      const { data, error } = await supabase
        .from("posts")
        .insert({
          author_id: adminProfile.id,
          content: adminPostContent.trim(),
          image_url,
          status: "approved",
          is_admin_post: true,
        })
        .select(
          "*, profiles!posts_author_id_fkey(full_name, job_role, sector, verification_status, role)"
        )
        .single();
      if (error) throw new Error(error.message);

      setPosts((prev) => [data as unknown as Post, ...prev]);
      setAdminPostContent("");
      setAdminPostImage(null);
      setShowAdminPostModal(false);
      alert("Official admin post is now live!");
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Failed to publish post");
    } finally {
      setBusy(false);
    }
  }

  // ---- SITE SETTINGS ----
  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1048576) return alert("Logo image must be under 1 MB.");
    const supabase = createClient();
    const ext = file.name.split(".").pop() || "png";
    const path = `logo_${Date.now()}.${ext}`;
    const { error } = await supabase.storage
      .from("site-assets")
      .upload(path, file, { contentType: file.type, upsert: true });
    if (error) return alert(error.message);
    const { data: pub } = supabase.storage.from("site-assets").getPublicUrl(path);
    setSettings((s) => ({ ...s, logo_url: pub.publicUrl }));
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("site_settings")
        .update({
          brand_name: settings.brand_name,
          brand_tagline: settings.brand_tagline,
          logo_url: settings.logo_url,
          primary_color: settings.primary_color,
          navy_color: settings.navy_color,
          accent_color: settings.accent_color,
          font_family: settings.font_family,
          consultant_whatsapp: settings.consultant_whatsapp,
          consultant_message: settings.consultant_message,
          updated_at: new Date().toISOString(),
        })
        .eq("id", 1);
      if (error) throw new Error(error.message);
      alert("Site theme, logo & WhatsApp settings saved!");
      router.refresh();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setBusy(false);
    }
  }

  // Derived lists
  const candidateProfiles = profiles.filter((p) => p.role !== "admin");
  const filteredProfiles = candidateProfiles.filter((p) =>
    profileFilter === "all" ? true : p.verification_status === profileFilter
  );

  const nowIso = new Date().toISOString();
  const activeJobs = jobs.filter((j) => j.is_active && j.expires_at > nowIso);
  const expiredJobs = jobs.filter((j) => !j.is_active || j.expires_at <= nowIso);
  const visibleJobs = jobTab === "active" ? activeJobs : expiredJobs;

  const selectedJobApps = selectedJobId
    ? applications.filter((a) => a.job_id === selectedJobId)
    : [];
  const selectedJobObj = jobs.find((j) => j.id === selectedJobId) || null;
  const shortlistedCount = selectedJobApps.filter((a) => a.status === "shortlisted").length;

  const pendingPosts = posts.filter((p) => p.status === "pending");
  const livePosts = posts.filter(
    (p) =>
      p.status === "approved" &&
      (p.is_admin_post ||
        p.profiles?.role === "admin" ||
        p.profiles?.verification_status === "verified")
  );

  return (
    <div className="space-y-6">
      {/* HEADER + NOTIFICATIONS */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="eyebrow mb-2">Recruitify Control Center</span>
          <h1 className="text-2xl md:text-3xl font-extrabold text-[var(--navy)]">
            Admin Panel
          </h1>
        </div>

        <div className="relative">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="rc-btn rc-btn-light relative"
          >
            <Bell className="w-4 h-4" />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span className="bg-red-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full">
                {unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 p-4">
              <div className="flex justify-between items-center pb-2 mb-2 border-b border-slate-100">
                <b className="text-xs text-[var(--navy)]">Live Admin Alerts</b>
                {unreadCount > 0 && (
                  <button
                    disabled={actionBusy}
                    onClick={markAllNotificationsRead}
                    className="text-[11px] font-bold text-[var(--blue)] hover:underline"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 overflow-y-auto space-y-2">
                {notifications.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-xl text-xs border ${
                        n.is_read
                          ? "bg-white border-slate-100 text-slate-500"
                          : "bg-blue-50/70 border-blue-100 text-[var(--navy)] font-semibold"
                      }`}
                    >
                      <p>{n.message}</p>
                      <span className="text-[10px] text-slate-400 block mt-1">
                        {new Date(n.created_at).toLocaleString("en-IN")}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TABS */}
      <div className="flex flex-wrap gap-2">
        {[
          {
            id: "profiles",
            label: `Profiles Queue (${candidateProfiles.filter((p) => p.verification_status === "pending").length})`,
            icon: Users,
          },
          { id: "jobs", label: `Jobs & Shortlists (${jobs.length})`, icon: Briefcase },
          { id: "posts", label: `Posts Queue (${pendingPosts.length})`, icon: FileText },
          { id: "settings", label: "Site Theme & WhatsApp", icon: Palette },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`rc-btn ${active ? "rc-btn-primary" : "rc-btn-light"}`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: PROFILES & VERIFICATION ==================== */}
      {tab === "profiles" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["pending", "verified", "rejected", "all"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setProfileFilter(f)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border ${
                  profileFilter === f
                    ? "bg-[var(--navy)] text-white border-[var(--navy)]"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                {f} (
                {f === "all"
                  ? candidateProfiles.length
                  : candidateProfiles.filter((p) => p.verification_status === f).length}
                )
              </button>
            ))}
          </div>

          {filteredProfiles.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-sm text-slate-500">
              No profiles in this filter.
            </div>
          ) : (
            <div className="grid gap-4">
              {filteredProfiles.map((p) => {
                const userAppeals = appeals.filter((a) => a.user_id === p.id);
                return (
                  <div
                    key={p.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-base font-extrabold text-[var(--navy)]">
                            {p.full_name || "Unnamed User"}
                          </h3>
                          <VerificationBadge status={p.verification_status} size="sm" />
                          {!p.profile_completed && (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                              Incomplete
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {p.email} · {p.phone || "No phone"} · {p.sector || "No sector"} ·{" "}
                          {p.job_role || "No role"} ({p.experience_years || 0} yrs) ·{" "}
                          {p.location || "No location"}
                        </p>
                        {p.skills?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {p.skills.map((sk) => (
                              <span
                                key={sk}
                                className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full"
                              >
                                {sk}
                              </span>
                            ))}
                          </div>
                        )}
                        {p.bio && <p className="text-xs text-slate-600 mt-2">{p.bio}</p>}
                        {p.rejection_reason && (
                          <p className="text-xs text-red-700 bg-red-50 px-3 py-1.5 rounded-lg mt-2 inline-block">
                            <strong>Rejection Reason:</strong> {p.rejection_reason}
                          </p>
                        )}

                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => viewResume(p.resume_path)}
                          className="rc-btn rc-btn-light !py-2 !px-3 !text-xs"
                        >
                          <FileText className="w-3.5 h-3.5" /> View Resume
                        </button>
                        {p.verification_status !== "verified" && (
                          <button
                            disabled={actionBusy}
                            onClick={() => verifyUser(p.id)}
                            className="rc-btn bg-blue-600 text-white hover:bg-blue-700 !py-2 !px-3 !text-xs"
                          >
                            <BadgeCheck className="w-3.5 h-3.5" /> Verify (Blue Tick)
                          </button>
                        )}
                        <button
                          disabled={actionBusy}
                          onClick={() => {
                            setRejectModalUser(p);
                            setRejectReason(p.rejection_reason || "");
                          }}
                          className="rc-btn bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 !py-2 !px-3 !text-xs"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                        {userAppeals.length > 0 && (
                          <button
                            onClick={() => setAppealUser(p)}
                            className="rc-btn bg-amber-50 text-amber-800 border border-amber-200 !py-2 !px-3 !text-xs"
                          >
                            Appeals ({userAppeals.length})
                          </button>
                        )}
                        <button
                          disabled={actionBusy}
                          onClick={() => toggleBlockMessages(p)}
                          className="rc-btn rc-btn-light !py-2 !px-3 !text-xs"
                          title="Block or unblock user appeal messages"
                        >
                          <MessageSquareOff className="w-3.5 h-3.5" />
                          {p.is_messaging_blocked ? "Unblock Msgs" : "Block Msgs"}
                        </button>
                        <button
                          disabled={actionBusy}
                          onClick={() => blacklistUser(p)}
                          className="rc-btn bg-slate-900 text-white hover:bg-black !py-2 !px-3 !text-xs"
                        >
                          <Ban className="w-3.5 h-3.5" /> Blacklist Email
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {rejectModalUser && (
        <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4">
          <form
            onSubmit={submitRejection}
            className="bg-white rounded-2xl p-6 w-full max-w-md space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-extrabold text-[var(--navy)]">
              Reject {rejectModalUser.full_name || rejectModalUser.email}
            </h3>
            <p className="text-xs text-slate-500">
              Provide a valid reason. This will show a red alert on their profile, reject their active applications, and hide their posts.
            </p>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Resume is incomplete / details do not match..."
              className="w-full border border-slate-200 rounded-xl p-3 text-sm outline-none focus:border-red-500"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setRejectModalUser(null)}
                className="rc-btn rc-btn-light"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={actionBusy}
                className="rc-btn bg-red-600 text-white"
              >
                {actionBusy ? "Rejecting..." : "Confirm Reject"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* APPEALS THREAD MODAL (LIVE) */}
      {appealUser && (
        <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg space-y-4 shadow-2xl">
            <div className="flex justify-between items-center">
              <h3 className="text-base font-extrabold text-[var(--navy)]">
                Rejection Appeals — {appealUser.full_name || appealUser.email}
              </h3>
              <button
                onClick={() => setAppealUser(null)}
                className="text-xs font-bold text-slate-500"
              >
                Close ✕
              </button>
            </div>
            <div
              ref={adminChatBoxRef}
              className="max-h-64 overflow-y-auto space-y-2 pr-1 scroll-smooth"
            >
              {activeUserAppeals.map((a) => (
                <div
                  key={a.id}
                  className={`p-3 rounded-xl text-xs ${
                    a.sender_role === "admin"
                      ? "bg-blue-50 text-blue-900"
                      : "bg-slate-100 text-slate-800"
                  }`}
                >
                  <b className="block mb-0.5">
                    {a.sender_role === "admin"
                      ? "You (Admin)"
                      : appealUser.full_name || "User"}
                  </b>
                  {a.message}
                </div>
              ))}
            </div>
            <form onSubmit={sendAdminAppealReply} className="flex gap-2">
              <input
                value={adminReply}
                onChange={(e) => setAdminReply(e.target.value)}
                placeholder="Optional reply to candidate..."
                className="min-w-0 flex-1 border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none"
              />
              <button
                type="submit"
                disabled={actionBusy || !adminReply.trim()}
                className="rc-btn rc-btn-primary !py-2 !px-4 !text-xs shrink-0"
              >
                <Send className="w-3.5 h-3.5" /> {actionBusy ? "Sending..." : "Reply"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: JOBS & APPLICANTS + BULK PDF ==================== */}
      {tab === "jobs" && (
        <div className="grid lg:grid-cols-[0.95fr_1.05fr] gap-6 items-start">
          {/* ADD JOB FORM */}
          <form
            onSubmit={handleCreateJob}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
          >
            <h2 className="text-lg font-extrabold text-[var(--navy)] flex items-center gap-2">
              <Plus className="w-5 h-5 text-[var(--blue)]" /> List a New Job
            </h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  JOB TITLE *
                </label>
                <input
                  required
                  value={newJob.title}
                  onChange={(e) => setNewJob({ ...newJob, title: e.target.value })}
                  placeholder="e.g., Senior Business Development Manager"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  COMPANY / CLIENT LABEL
                </label>
                <input
                  value={newJob.company_label}
                  onChange={(e) => setNewJob({ ...newJob, company_label: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  SECTOR *
                </label>
                <select
                  value={newJob.sector}
                  onChange={(e) => setNewJob({ ...newJob, sector: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {SECTORS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  LOCATION *
                </label>
                <select
                  value={newJob.location}
                  onChange={(e) => setNewJob({ ...newJob, location: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
                >
                  {LOCATIONS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  AUTO-EXPIRY DATE & TIME *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={newJob.expires_at}
                  onChange={(e) => setNewJob({ ...newJob, expires_at: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  SALARY RANGE (OPTIONAL)
                </label>
                <input
                  value={newJob.salary_range}
                  onChange={(e) => setNewJob({ ...newJob, salary_range: e.target.value })}
                  placeholder="e.g., 10–14 LPA"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  TAGS (COMMA SEPARATED)
                </label>
                <input
                  value={newJob.tags}
                  onChange={(e) => setNewJob({ ...newJob, tags: e.target.value })}
                  placeholder="Sales, B2B, Growth"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  JOB DESCRIPTION *
                </label>
                <textarea
                  required
                  rows={4}
                  value={newJob.description}
                  onChange={(e) => setNewJob({ ...newJob, description: e.target.value })}
                  placeholder="Responsibilities, requirements, and ideal candidate profile..."
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="rc-btn rc-btn-primary w-full justify-center"
            >
              {busy ? "Publishing..." : "Publish Job Listing ↗"}
            </button>
          </form>

          {/* JOBS LIST + EXPIRED RENEW + APPLICANTS */}
          <div className="space-y-4">
            <div className="flex gap-2">
              <button
                onClick={() => setJobTab("active")}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold ${
                  jobTab === "active"
                    ? "bg-[var(--navy)] text-white"
                    : "bg-white border border-slate-200 text-slate-600"
                }`}
              >
                Active Jobs ({activeJobs.length})
              </button>
              <button
                onClick={() => setJobTab("expired")}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold ${
                  jobTab === "expired"
                    ? "bg-red-700 text-white"
                    : "bg-white border border-slate-200 text-slate-600"
                }`}
              >
                Expired Jobs ({expiredJobs.length})
              </button>
            </div>

            <div className="space-y-3">
              {visibleJobs.length === 0 ? (
                <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs text-slate-500">
                  No {jobTab} jobs right now.
                </div>
              ) : (
                visibleJobs.map((j) => {
                  const jApps = applications.filter((a) => a.job_id === j.id);
                  const jShort = jApps.filter((a) => a.status === "shortlisted").length;
                  return (
                    <div
                      key={j.id}
                      className={`bg-white border rounded-2xl p-4 shadow-sm ${
                        selectedJobId === j.id
                          ? "border-[var(--blue)] ring-2 ring-blue-100"
                          : "border-slate-200"
                      }`}
                    >
                      <div className="flex flex-wrap justify-between items-start gap-2">
                        <div>
                          <h3 className="font-extrabold text-sm text-[var(--navy)]">{j.title}</h3>
                          <p className="text-[11px] text-slate-500">
                            {j.sector} · {j.location} · Expires:{" "}
                            {new Date(j.expires_at).toLocaleString("en-IN")}
                          </p>
                        </div>
                        <button
                          onClick={() => setSelectedJobId(j.id)}
                          className="rc-btn rc-btn-light !py-1.5 !px-3 !text-xs"
                        >
                          Applicants ({jApps.length} · Shortlisted: {jShort})
                        </button>
                      </div>

                      {jobTab === "expired" && (
                        <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                          <input
                            type="datetime-local"
                            value={renewDates[j.id] || ""}
                            onChange={(e) =>
                              setRenewDates((d) => ({ ...d, [j.id]: e.target.value }))
                            }
                            className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
                          />
                          <button
                            disabled={actionBusy}
                            onClick={() => renewJobDate(j.id)}
                            className="rc-btn rc-btn-primary !py-1.5 !px-3 !text-xs"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Renew Job Date
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* APPLICANTS PANEL FOR SELECTED JOB */}
            {selectedJobObj && (
              <div className="bg-white border-2 border-[var(--blue)] rounded-2xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-extrabold text-base text-[var(--navy)]">
                      Applicants — {selectedJobObj.title}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Total: {selectedJobApps.length} | Shortlisted: {shortlistedCount}
                    </p>
                  </div>

                  {shortlistedCount > 0 && (
                    <a
                      href={`/api/admin/export-shortlisted?jobId=${selectedJobObj.id}`}
                      className="rc-btn bg-emerald-600 hover:bg-emerald-700 text-white !py-2 !px-4 !text-xs"
                    >
                      <Download className="w-4 h-4" />
                      Download Shortlisted PDF ({shortlistedCount})
                    </a>
                  )}
                </div>

                {selectedJobApps.length === 0 ? (
                  <p className="text-xs text-slate-500">No applications received yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {selectedJobApps.map((app) => (
                      <div
                        key={app.id}
                        className="p-3.5 rounded-xl border border-slate-200 bg-[#fafbfd] flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <b className="text-xs text-[var(--navy)] block">
                            {app.profiles?.full_name || app.profiles?.email}
                          </b>
                          <span className="text-[11px] text-slate-500">
                            {app.profiles?.job_role} · {app.profiles?.experience_years || 0} yrs ·{" "}
                            {app.profiles?.phone}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => viewResume(app.profiles?.resume_path || null)}
                            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold"
                          >
                            CV
                          </button>
                          <button
                            disabled={actionBusy}
                            onClick={() => updateApplicationStatus(app.id, "shortlisted")}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              app.status === "shortlisted"
                                ? "bg-emerald-600 text-white"
                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            }`}
                          >
                            Shortlist
                          </button>
                          <button
                            disabled={actionBusy}
                            onClick={() => updateApplicationStatus(app.id, "rejected")}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                              app.status === "rejected"
                                ? "bg-red-600 text-white"
                                : "bg-red-50 text-red-700 border border-red-200"
                            }`}
                          >
                            Reject
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: POSTS MODERATION & PUBLIC FEED VIEW ==================== */}
      {tab === "posts" && (
        <div className="space-y-8">
          {/* Header with compact + Create Official Post button */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold text-[var(--navy)]">
              Pending Posts Queue ({pendingPosts.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowAdminPostModal(true)}
              className="rc-btn rc-btn-primary !py-2 !px-4 !text-xs"
            >
              <Plus className="w-4 h-4" /> Create Official Post
            </button>
          </div>

          {pendingPosts.length === 0 ? (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs text-slate-500">
              No pending posts waiting for review.
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {pendingPosts.map((post) => (
                <div
                  key={post.id}
                  className="bg-white border border-amber-200 rounded-2xl p-5 space-y-3 shadow-sm"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <b className="text-sm text-[var(--navy)]">
                        {post.profiles?.full_name || "User"}
                      </b>
                      <span className="ml-2 text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        Pending
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(post.created_at).toLocaleDateString("en-IN")}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 whitespace-pre-line">{post.content}</p>
                  {post.image_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.image_url}
                      alt="Post media"
                      className="max-h-56 rounded-xl border border-slate-100"
                    />
                  )}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                    <button
                      disabled={actionBusy}
                      onClick={() => moderatePost(post.id, "approved")}
                      className="rc-btn bg-emerald-600 text-white !py-1.5 !px-3 !text-xs"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Publish
                    </button>
                    <button
                      disabled={actionBusy}
                      onClick={() => moderatePost(post.id, "rejected")}
                      className="rc-btn bg-amber-50 text-amber-800 border border-amber-200 !py-1.5 !px-3 !text-xs"
                    >
                      Reject
                    </button>
                    <button
                      disabled={actionBusy}
                      onClick={() => deletePost(post.id)}
                      className="rc-btn bg-red-50 text-red-700 border border-red-200 !py-1.5 !px-3 !text-xs ml-auto"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ALL LIVE POSTS (EXACT PUBLIC FEED VIEW FOR ADMIN) */}
          <div className="space-y-4 pt-4 border-t border-slate-200">
            <h2 className="text-xl font-extrabold text-[var(--navy)]">
              All Live Posts — Public Feed View ({livePosts.length})
            </h2>
            {livePosts.length === 0 ? (
              <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-xs text-slate-500">
                No approved live posts yet.
              </div>
            ) : (
              <div className="grid md:grid-cols-2 gap-5">
                {livePosts.map((post) => (
                  <div key={post.id} className="space-y-2">
                    <PostCard
                      post={post}
                      currentUserId={adminProfile.id}
                      initialLiked={false}
                    />
                    <div className="flex justify-end gap-2 px-1">
                      <button
                        disabled={actionBusy}
                        onClick={() => moderatePost(post.id, "rejected")}
                        className="text-xs font-bold text-amber-700 hover:underline"
                      >
                        Hide / Unpublish
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        disabled={actionBusy}
                        onClick={() => deletePost(post.id)}
                        className="text-xs font-bold text-red-600 hover:underline"
                      >
                        Delete Post
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE OFFICIAL ADMIN POST MODAL */}
      {showAdminPostModal && (
        <div className="fixed inset-0 bg-black/50 z-50 grid place-items-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[var(--navy)]">
                Create Official Admin Post
              </h3>
              <button
                type="button"
                onClick={() => setShowAdminPostModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Admin posts publish immediately with an Official badge.
            </p>
            <form onSubmit={handleAdminCreatePost} className="space-y-4">
              <textarea
                required
                rows={4}
                value={adminPostContent}
                onChange={(e) => setAdminPostContent(e.target.value)}
                placeholder="Write an announcement, hiring drive update, or career tip..."
                className="w-full border border-slate-200 rounded-xl p-3 text-sm outline-none focus:border-[var(--blue)]"
              />
              <div>
                <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                  OPTIONAL IMAGE (MAX 1 MB)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setAdminPostImage(e.target.files?.[0] || null)}
                  className="text-xs"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setShowAdminPostModal(false)}
                  className="rc-btn rc-btn-light"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !adminPostContent.trim()}
                  className="rc-btn rc-btn-primary"
                >
                  {busy ? "Publishing..." : "Publish Official Post ↗"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== TAB 4: SITE SETTINGS (THEME, LOGO, FONT, WHATSAPP) ==================== */}
      {tab === "settings" && (
        <form
          onSubmit={saveSettings}
          className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm max-w-2xl space-y-5"
        >
          <h2 className="text-lg font-extrabold text-[var(--navy)]">
            Branding, Theme & Consultant WhatsApp Settings
          </h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                BRAND NAME
              </label>
              <input
                value={settings.brand_name}
                onChange={(e) => setSettings({ ...settings, brand_name: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                BRAND TAGLINE
              </label>
              <input
                value={settings.brand_tagline}
                onChange={(e) => setSettings({ ...settings, brand_tagline: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                SITE LOGO (UPLOAD OR PASTE URL)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  value={settings.logo_url || ""}
                  onChange={(e) => setSettings({ ...settings, logo_url: e.target.value || null })}
                  placeholder="https://... (leave blank for default 'r.' badge)"
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="text-xs"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                PRIMARY THEME COLOR
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.primary_color}
                  onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                  className="w-10 h-10 rounded border"
                />
                <input
                  value={settings.primary_color}
                  onChange={(e) => setSettings({ ...settings, primary_color: e.target.value })}
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                DARK NAVY COLOR
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.navy_color}
                  onChange={(e) => setSettings({ ...settings, navy_color: e.target.value })}
                  className="w-10 h-10 rounded border"
                />
                <input
                  value={settings.navy_color}
                  onChange={(e) => setSettings({ ...settings, navy_color: e.target.value })}
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                ACCENT COLOR
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={settings.accent_color}
                  onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                  className="w-10 h-10 rounded border"
                />
                <input
                  value={settings.accent_color}
                  onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                  className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                SITE FONT FAMILY
              </label>
              <select
                value={settings.font_family}
                onChange={(e) => setSettings({ ...settings, font_family: e.target.value })}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-white"
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 pt-3 border-t border-slate-100">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                CONSULTANT TAB — WHATSAPP NUMBER (WITH COUNTRY CODE, NO +)
              </label>
              <input
                value={settings.consultant_whatsapp}
                onChange={(e) =>
                  setSettings({ ...settings, consultant_whatsapp: e.target.value })
                }
                placeholder="919876543210"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-[11px] font-extrabold text-slate-600 block mb-1">
                CONSULTANT DEFAULT WHATSAPP MESSAGE
              </label>
              <input
                value={settings.consultant_message}
                onChange={(e) =>
                  setSettings({ ...settings, consultant_message: e.target.value })
                }
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rc-btn rc-btn-primary w-full justify-center !py-3"
          >
            {busy ? "Saving Settings..." : "Save & Apply Changes Live"}
          </button>
        </form>
      )}
    </div>
  );
}