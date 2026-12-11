import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSiteSettings } from "@/lib/settings";
import { AdminDashboard } from "@/components/AdminDashboard";
import type {
  Profile,
  Job,
  JobApplication,
  Post,
  AdminNotification,
  RejectionAppeal,
} from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/admin");

  const { data: meData } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  const me = meData as Profile | null;
  if (!me || me.role !== "admin") {
    redirect("/profile");
  }

  const [
    { data: profiles },
    { data: jobs },
    { data: applications },
    { data: posts },
    { data: notifications },
    { data: appeals },
    settings,
  ] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    supabase.from("jobs").select("*").order("created_at", { ascending: false }),
    supabase
      .from("job_applications")
      .select("*, profiles(*), jobs(*)")
      .order("applied_at", { ascending: false }),
    supabase
      .from("posts")
      .select("*, profiles!posts_author_id_fkey(full_name, job_role, sector, verification_status, role)")
      .order("created_at", { ascending: false }),
    supabase
      .from("admin_notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("rejection_appeals")
      .select("*")
      .order("created_at", { ascending: true }),
    getSiteSettings(),
  ]);

  return (
    <div className="bg-[#f5f7fb] min-h-[85vh] py-10">
      <div className="rc-container">
        <AdminDashboard
          adminProfile={me}
          initialProfiles={(profiles as Profile[]) || []}
          initialJobs={(jobs as Job[]) || []}
          initialApplications={(applications as unknown as JobApplication[]) || []}
          initialPosts={(posts as unknown as Post[]) || []}
          initialNotifications={(notifications as AdminNotification[]) || []}
          initialAppeals={(appeals as RejectionAppeal[]) || []}
          initialSettings={settings}
        />
      </div>
    </div>
  );
}
