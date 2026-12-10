import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileClient } from "@/components/ProfileClient";
import type { Profile, JobApplication, RejectionAppeal } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login?next=/profile");

  const { data: profileData } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profileData) redirect("/login");
  const profile = profileData as Profile;

  if (profile.role === "admin") {
    redirect("/admin");
  }

  let queueNumber: number | null = null;
  if (profile.verification_status === "pending" && profile.profile_completed) {
    const { data: qPos } = await supabase.rpc("get_user_queue_position", {
      target_user_id: user.id,
    });
    queueNumber = typeof qPos === "number" ? qPos : null;
  }

  const { data: appsData } = await supabase
    .from("job_applications")
    .select("*, jobs(*)")
    .eq("user_id", user.id)
    .order("applied_at", { ascending: false });

  const { data: appealsData } = await supabase
    .from("rejection_appeals")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true });

  return (
    <div className="bg-[#f5f7fb] min-h-[80vh] py-10">
      <div className="rc-container">
        <ProfileClient
          initialProfile={profile}
          queueNumber={queueNumber}
          applications={(appsData as unknown as JobApplication[]) || []}
          initialAppeals={(appealsData as RejectionAppeal[]) || []}
        />
      </div>
    </div>
  );
}
