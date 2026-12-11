import { createClient } from "@/lib/supabase/server";
import { PostsFeed } from "@/components/PostsFeed";
import type { Post, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function PostsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let profile: Profile | null = null;
  let myPendingPosts: Post[] = [];
  let adminPendingPosts: Post[] = [];
  let likedPostIds: string[] = [];

  if (user) {
    const { data: p } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .single();
    profile = (p as Profile) || null;

    const { data: pending } = await supabase
      .from("posts")
      .select("*")
      .eq("author_id", user.id)
      .eq("status", "pending")
      .order("created_at", { ascending: false });
    myPendingPosts = (pending as Post[]) || [];

    // 1. Admin ke liye saari pending posts (exact author FK ke saath)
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

    const { data: likes } = await supabase
      .from("post_likes")
      .select("post_id")
      .eq("user_id", user.id);
    likedPostIds = (likes || []).map((l) => l.post_id);
  }

  // 2. Top Posts query (exact author FK ke saath)
  const { data: topPostsRaw } = await supabase
    .from("posts")
    .select(
      "*, profiles!posts_author_id_fkey(full_name, job_role, sector, verification_status, role)"
    )
    .eq("status", "approved")
    .order("likes_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(12);

  // 3. All Posts query (exact author FK ke saath)
  const { data: allPostsRaw } = await supabase
    .from("posts")
    .select(
      "*, profiles!posts_author_id_fkey(full_name, job_role, sector, verification_status, role)"
    )
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(60);

  // Sirf Admin ya Verified users ki posts hi public feed mein dikhengi (Rejected users ki hide rahengi)
  const isVisiblePublicPost = (p: Post) =>
    p.is_admin_post ||
    p.profiles?.role === "admin" ||
    p.profiles?.verification_status === "verified";

  const topPosts = ((topPostsRaw as unknown as Post[]) || [])
    .filter(isVisiblePublicPost)
    .slice(0, 3);

  const allPosts = ((allPostsRaw as unknown as Post[]) || []).filter(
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
          topPosts={topPosts}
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