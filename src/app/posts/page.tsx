import { createClient } from "@/lib/supabase/server";
import { PostsFeed } from "@/components/PostsFeed";
import type { Post, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PostsPage() {
  const supabase = await createClient();

  // Step 1: User auth + saari approved posts ek saath parallel fetch karo
  const [authRes, allPostsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from("posts")
      .select(
        "*, profiles!posts_author_id_fkey(full_name, job_role, sector, verification_status, role)"
      )
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(60),
  ]);

  const user = authRes.data.user;

  let profile: Profile | null = null;
  let myPendingPosts: Post[] = [];
  let adminPendingPosts: Post[] = [];
  let likedPostIds: string[] = [];

  // Step 2: Agar user logged in hai, toh uski profile, likes aur pending posts ek saath fetch karo
  if (user) {
    const [profileRes, myPendingRes, likesRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", user.id).single(),
      supabase
        .from("posts")
        .select("*")
        .eq("author_id", user.id)
        .eq("status", "pending")
        .order("created_at", { ascending: false }),
      supabase.from("post_likes").select("post_id").eq("user_id", user.id),
    ]);

    profile = (profileRes.data as Profile) || null;
    myPendingPosts = (myPendingRes.data as Post[]) || [];
    likedPostIds = (likesRes.data || []).map((l) => l.post_id);

    if (profile?.role === "admin") {
      const { data: allPending } = await supabase
        .from("posts")
        .select(
          "*, profiles!posts_author_id_fkey(full_name, job_role, sector, verification_status, role)"
        )
        .eq("status", "pending")
        .order("created_at", { ascending: false });
      adminPendingPosts = (allPending as unknown as Post[]) || [];
    }
  }

  const isVisiblePublicPost = (p: Post) =>
    p.is_admin_post ||
    p.profiles?.role === "admin" ||
    p.profiles?.verification_status === "verified";

  const allPosts = ((allPostsRes.data as unknown as Post[]) || []).filter(
    isVisiblePublicPost
  );

  return (
    <div className="bg-[#f5f7fb] min-h-[80vh] py-12">
      <div className="rc-container">
        <div className="mb-8">
          <span className="eyebrow mb-3">100% Human-Moderated Community</span>
          <h1 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)]">
            Verified Community Posts
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Every post is admin-approved. Like the updates you appreciate — zero comments, zero spam.
          </p>
        </div>

        <PostsFeed
          allPosts={allPosts}
          myPendingPosts={myPendingPosts}
          adminPendingPosts={adminPendingPosts}
          profile={profile}
          likedPostIds={likedPostIds}
        />
      </div>
    </div>
  );
}