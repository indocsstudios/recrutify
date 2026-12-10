import { createClient } from "@/lib/supabase/server";
import { JobsBoard } from "@/components/JobsBoard";
import type { Job, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
  let appliedIds: string[] = [];

  if (user) {
    const { data: p } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    profile = (p as Profile) || null;

    const { data: apps } = await supabase
      .from("job_applications")
      .select("job_id")
      .eq("user_id", user.id);
    appliedIds = (apps || []).map((a) => a.job_id);
  }

  // Only active, non-expired jobs
  const { data: jobsData } = await supabase
    .from("jobs")
    .select("*")
    .eq("is_active", true)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false });

  return (
    <div className="bg-[#f5f7fb] min-h-[80vh] py-12">
      <div className="rc-container">
        <div className="mb-8">
          <span className="eyebrow mb-3">Active Openings</span>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)]">
            Find your next verified opportunity.
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Jobs automatically close once their deadline passes. Blue-tick verified candidates can apply directly.
          </p>
        </div>

        <JobsBoard
          jobs={(jobsData as Job[]) || []}
          profile={profile}
          initialAppliedJobIds={appliedIds}
        />
      </div>
    </div>
  );
}
