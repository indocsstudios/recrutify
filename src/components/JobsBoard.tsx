"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SECTORS, LOCATIONS, type Job, type Profile } from "@/types/database";
import { Search, Lock, CheckCircle2, Clock, Sparkles, Briefcase } from "lucide-react";

interface JobsBoardProps {
  jobs: Job[];
  profile: Profile | null;
  initialAppliedJobIds: string[];
}

export function JobsBoard({
  jobs,
  profile,
  initialAppliedJobIds,
}: JobsBoardProps) {
  const router = useRouter();
  const hasProfileSector = Boolean(profile?.sector);

  // Default to showing profile-matched sector jobs if user has a sector set
  const [matchMyProfile, setMatchMyProfile] = useState(hasProfileSector);
  const [search, setSearch] = useState("");
  const [sectorFilter, setSectorFilter] = useState(hasProfileSector ? profile!.sector : "");
  const [locationFilter, setLocationFilter] = useState("");
  const [appliedIds, setAppliedIds] = useState<Set<string>>(new Set(initialAppliedJobIds));
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const isVerified = profile?.verification_status === "verified";

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      const activeSector = matchMyProfile && profile?.sector ? profile.sector : sectorFilter;
      const okSector = !activeSector || job.sector === activeSector;
      const okLoc = !locationFilter || job.location === locationFilter;
      const okSearch =
        !q ||
        job.title.toLowerCase().includes(q) ||
        job.description.toLowerCase().includes(q) ||
        job.sector.toLowerCase().includes(q) ||
        (job.tags || []).some((t) => t.toLowerCase().includes(q));
      return okSector && okLoc && okSearch;
    });
  }, [jobs, search, sectorFilter, locationFilter, matchMyProfile, profile]);

  async function handleApply(jobId: string) {
    if (!profile) {
      router.push("/login?next=/jobs");
      return;
    }
    if (!isVerified) return;

    setApplyingId(jobId);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("job_applications").insert({
        job_id: jobId,
        user_id: profile.id,
        status: "applied",
      });
      if (error) throw new Error(error.message);
      setAppliedIds((prev) => new Set(prev).add(jobId));
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : "Could not submit application.");
    } finally {
      setApplyingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Unverified Notice Banner */}
      {profile && !isVerified && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Your profile is currently <strong>{profile.verification_status}</strong>. You can
              view jobs now, and <strong>Apply Now</strong> will unlock as soon as Admin approves your Blue Tick.
            </span>
          </div>
          <button
            onClick={() => router.push("/profile")}
            className="font-extrabold underline"
          >
            Check Queue Status →
          </button>
        </div>
      )}

      {/* Profile Match Toggle + Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
        {hasProfileSector && (
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-xs font-bold text-[var(--navy)]">
              <Sparkles className="w-4 h-4 text-[var(--blue)]" />
              <span>
                Showing jobs matched to your profile sector:{" "}
                <strong className="text-[var(--blue)]">{profile?.sector}</strong>
              </span>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={matchMyProfile}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setMatchMyProfile(checked);
                  setSectorFilter(checked ? profile?.sector || "" : "");
                }}
                className="rounded accent-[var(--blue)] w-4 h-4"
              />
              <span>Only show jobs matching my profile</span>
            </label>
          </div>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr] gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search job title, skill, or keyword..."
              className="w-full pl-10 pr-3 py-2.5 border border-slate-200 rounded-xl text-sm outline-none focus:border-[var(--blue)]"
            />
          </div>

          <select
            value={matchMyProfile && profile?.sector ? profile.sector : sectorFilter}
            onChange={(e) => {
              setMatchMyProfile(false);
              setSectorFilter(e.target.value);
            }}
            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-[var(--blue)]"
          >
            <option value="">All Sectors</option>
            {SECTORS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm bg-white outline-none focus:border-[var(--blue)]"
          >
            <option value="">All Locations</option>
            {LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Job Cards */}
      {filteredJobs.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center">
          <Briefcase className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <h3 className="font-extrabold text-[var(--navy)] text-base">
            No matching active jobs found
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            Try switching off the profile filter or broadening your search criteria.
          </p>
          {matchMyProfile && (
            <button
              onClick={() => {
                setMatchMyProfile(false);
                setSectorFilter("");
              }}
              className="rc-btn rc-btn-light mt-4"
            >
              Show All Industries
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredJobs.map((job) => {
            const alreadyApplied = appliedIds.has(job.id);
            const expiresDate = new Date(job.expires_at).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
              year: "numeric",
            });

            return (
              <article
                key={job.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 hover:border-blue-300 transition-all shadow-sm"
              >
                <div className="flex flex-col md:flex-row justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-extrabold bg-blue-50 text-[var(--blue)] px-2.5 py-0.5 rounded-full">
                        {job.sector}
                      </span>
                      <span className="text-[11px] text-slate-500 font-semibold">
                        {job.location} · {job.job_type}
                      </span>
                      {job.salary_range && (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                          {job.salary_range}
                        </span>
                      )}
                    </div>

                    <h2 className="text-xl font-extrabold text-[var(--navy)]">
                      {job.title}
                    </h2>
                    <p className="text-xs font-semibold text-slate-500">
                      {job.company_label}
                    </p>
                    <p className="text-sm text-slate-600 whitespace-pre-line leading-relaxed pt-1">
                      {job.description}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {(job.tags || []).map((tag) => (
                        <span
                          key={tag}
                          className="bg-slate-100 text-slate-600 text-[11px] font-bold px-2.5 py-1 rounded-full"
                        >
                          {tag}
                        </span>
                      ))}
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 ml-auto">
                        <Clock className="w-3.5 h-3.5" /> Closes {expiresDate}
                      </span>
                    </div>
                  </div>

                  <div className="flex md:flex-col items-end justify-center shrink-0 min-w-[165px]">
                    {alreadyApplied ? (
                      <span className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-extrabold w-full justify-center">
                        <CheckCircle2 className="w-4 h-4" /> Applied
                      </span>
                    ) : !profile ? (
                      <button
                        onClick={() => router.push("/login?next=/jobs")}
                        className="rc-btn rc-btn-primary w-full justify-center"
                      >
                        Login to Apply ↗
                      </button>
                    ) : !isVerified ? (
                      <button
                        disabled
                        title="Your profile must be Blue-Tick verified before applying"
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 text-xs font-bold cursor-not-allowed w-full justify-center"
                      >
                        <Lock className="w-3.5 h-3.5" /> Verification Required
                      </button>
                    ) : (
                      <button
                        onClick={() => handleApply(job.id)}
                        disabled={applyingId === job.id}
                        className="rc-btn rc-btn-primary w-full justify-center"
                      >
                        {applyingId === job.id ? "Applying..." : "Apply Now ↗"}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
