"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PostCard } from "@/components/PostCard";
import type { Post, Profile } from "@/types/database";
import {
  Flame,
  ImagePlus,
  Send,
  Clock,
  CheckCircle2,
  XCircle,
  Plus,
  X,
} from "lucide-react";

const MAX_IMAGE_BYTES = 1 * 1024 * 1024; // 1 MB

interface PostsFeedProps {
  allPosts: Post[];
  myPendingPosts: Post[];
  adminPendingPosts?: Post[];
  profile: Profile | null;
  likedPostIds: string[];
}

export function PostsFeed({
  allPosts,
  myPendingPosts,
  adminPendingPosts = [],
  profile,
  likedPostIds,
}: PostsFeedProps) {
  const router = useRouter();

  // Single source of truth for live sync across Top Viral Post & All Posts
  const [posts, setPosts] = useState<Post[]>(allPosts);
  const [likedSet, setLikedSet] = useState<Set<string>>(() => new Set(likedPostIds));
  const [busyLikeIds, setBusyLikeIds] = useState<Set<string>>(() => new Set());

  const [composerOpen, setComposerOpen] = useState(false);
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [moderatingId, setModeratingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    setPosts(allPosts);
  }, [allPosts]);

  // Live Realtime updates for likes_count across all viewers
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("posts-live-feed")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "posts" },
        (payload) => {
          const updated = payload.new as Post;
          setPosts((prev) =>
            prev.map((p) =>
              p.id === updated.id
                ? { ...p, likes_count: updated.likes_count, status: updated.status }
                : p
            )
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Sirf 1 sabse zyada liked viral post nikaalo (live recalculated)
  const viralPost = useMemo(() => {
    if (posts.length === 0) return null;
    return [...posts].sort((a, b) => {
      if ((b.likes_count || 0) !== (a.likes_count || 0)) {
        return (b.likes_count || 0) - (a.likes_count || 0);
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    })[0];
  }, [posts]);

  const canPost =
    profile && (profile.verification_status === "verified" || profile.role === "admin");

  async function handleToggleLike(postId: string) {
    if (!profile) {
      router.push("/login?next=/posts");
      return;
    }
    if (busyLikeIds.has(postId)) return;

    const currentlyLiked = likedSet.has(postId);
    const nextLiked = !currentlyLiked;

    // 1. Lock button & optimistic instant update in BOTH Top Post & All Posts
    setBusyLikeIds((prev) => new Set(prev).add(postId));
    setLikedSet((prev) => {
      const next = new Set(prev);
      if (nextLiked) next.add(postId);
      else next.delete(postId);
      return next;
    });
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, likes_count: Math.max(0, (p.likes_count || 0) + (nextLiked ? 1 : -1)) }
          : p
      )
    );

    const supabase = createClient();
    try {
      if (nextLiked) {
        const { error } = await supabase
          .from("post_likes")
          .insert({ post_id: postId, user_id: profile.id });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("post_likes")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", profile.id);
        if (error) throw error;
      }
    } catch {
      // Revert on error
      setLikedSet((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(postId);
        else next.delete(postId);
        return next;
      });
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, likes_count: Math.max(0, (p.likes_count || 0) + (currentlyLiked ? 1 : -1)) }
            : p
        )
      );
    } finally {
      setBusyLikeIds((prev) => {
        const next = new Set(prev);
        next.delete(postId);
        return next;
      });
    }
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setImageFile(null);
      setPreview(null);
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      alert("Only JPG, PNG, or WebP images are allowed.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      alert("Image must be 1 MB or smaller.");
      e.target.value = "";
      return;
    }
    setImageFile(file);
    setPreview(URL.createObjectURL(file));
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    if (!canPost || !content.trim() || submitting) return;
    setFeedback(null);
    setSubmitting(true);

    try {
      const supabase = createClient();
      let image_url: string | null = null;

      if (imageFile) {
        const ext = imageFile.name.split(".").pop() || "jpg";
        const path = `${profile.id}/post_${Date.now()}.${ext}`;
        const { error: upErr } = await supabase.storage
          .from("post-images")
          .upload(path, imageFile, { contentType: imageFile.type });
        if (upErr) throw new Error(upErr.message);

        const { data: pub } = supabase.storage.from("post-images").getPublicUrl(path);
        image_url = pub.publicUrl;
      }

      const isAdmin = profile.role === "admin";
      const { error } = await supabase.from("posts").insert({
        author_id: profile.id,
        content: content.trim(),
        image_url,
        status: isAdmin ? "approved" : "pending",
        is_admin_post: isAdmin,
      });

      if (error) throw new Error(error.message);

      setContent("");
      setImageFile(null);
      setPreview(null);
      setComposerOpen(false);
      setFeedback({
        type: "ok",
        text: isAdmin
          ? "Official post published live!"
          : "Post submitted to the Admin approval queue! It will go live once reviewed.",
      });
      router.refresh();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Failed to submit post.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickModerate(postId: string, status: "approved" | "rejected") {
    if (moderatingId) return;
    setModeratingId(postId);
    try {
      const supabase = createClient();
      const { error } = await supabase.from("posts").update({ status }).eq("id", postId);
      if (error) {
        alert(error.message);
        return;
      }
      router.refresh();
    } finally {
      setModeratingId(null);
    }
  }

  return (
    <div className="space-y-8 relative">
      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.type === "ok"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="font-bold">
            ✕
          </button>
        </div>
      )}

      {/* USER'S OWN PENDING POSTS */}
      {profile?.role !== "admin" && myPendingPosts.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2 shadow-sm">
          <h3 className="text-xs font-extrabold text-slate-600 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-600" /> Your posts awaiting Admin review ({myPendingPosts.length})
          </h3>
          {myPendingPosts.map((mp) => (
            <div
              key={mp.id}
              className="text-xs bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-between gap-3"
            >
              <span className="text-slate-700 line-clamp-1">{mp.content}</span>
              <span className="font-bold text-amber-700 shrink-0">In Queue</span>
            </div>
          ))}
        </div>
      )}

      {/* ADMIN QUICK APPROVAL QUEUE */}
      {profile?.role === "admin" && adminPendingPosts.length > 0 && (
        <section className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-amber-950 flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-700" />
              Posts Awaiting Your Approval ({adminPendingPosts.length})
            </h2>
            <span className="text-[11px] font-bold text-amber-800">
              Approve to publish live
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {adminPendingPosts.map((post) => (
              <div
                key={post.id}
                className="bg-white border border-amber-200 rounded-xl p-4 space-y-3 shadow-sm"
              >
                <div className="flex justify-between text-xs">
                  <b className="text-[var(--navy)]">
                    {post.profiles?.full_name || "Verified Member"}
                  </b>
                  <span className="text-slate-400">
                    {new Date(post.created_at).toLocaleDateString("en-IN")}
                  </span>
                </div>
                <p className="text-xs text-slate-700 whitespace-pre-line">{post.content}</p>
                {post.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.image_url}
                    alt="Pending attachment"
                    className="max-h-40 rounded-lg border border-slate-100"
                  />
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    disabled={moderatingId === post.id}
                    onClick={() => handleQuickModerate(post.id, "approved")}
                    className="rc-btn bg-emerald-600 text-white !py-1.5 !px-3 !text-xs"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {moderatingId === post.id ? "Working..." : "Approve & Publish"}
                  </button>
                  <button
                    type="button"
                    disabled={moderatingId === post.id}
                    onClick={() => handleQuickModerate(post.id, "rejected")}
                    className="rc-btn bg-red-50 text-red-700 border border-red-200 !py-1.5 !px-3 !text-xs"
                  >
                    <XCircle className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TOP POST (MOST LIKED — SIRF 1 VIRAL POST) */}
      {viralPost && (
        <section>
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-[var(--orange)]" />
              <h2 className="text-xl font-extrabold text-[var(--navy)]">
                Top Post (Most Liked)
              </h2>
              <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                #1 Viral
              </span>
            </div>

            {canPost && (
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="rc-btn rc-btn-primary !py-2 !px-3.5 !text-xs shrink-0"
              >
                <Plus className="w-4 h-4" /> New Post
              </button>
            )}
          </div>

          <div className="max-w-2xl">
            <PostCard
              post={viralPost}
              currentUserId={profile?.id || null}
              initialLiked={likedSet.has(viralPost.id)}
              controlledLiked={likedSet.has(viralPost.id)}
              controlledLikesCount={viralPost.likes_count}
              onToggleLike={handleToggleLike}
              likeBusy={busyLikeIds.has(viralPost.id)}
            />
          </div>
        </section>
      )}

      {/* ALL APPROVED POSTS FEED */}
      <section>
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-xl font-extrabold text-[var(--navy)]">
            Latest Verified Posts ({posts.length})
          </h2>
          {canPost && !viralPost && (
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="rc-btn rc-btn-primary !py-2 !px-3.5 !text-xs shrink-0"
            >
              <Plus className="w-4 h-4" /> New Post
            </button>
          )}
        </div>

        {posts.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center text-sm text-slate-500">
            No approved posts yet. Click the <strong>+</strong> button to publish the first one!
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={profile?.id || null}
                initialLiked={likedSet.has(post.id)}
                controlledLiked={likedSet.has(post.id)}
                controlledLikesCount={post.likes_count}
                onToggleLike={handleToggleLike}
                likeBusy={busyLikeIds.has(post.id)}
              />
            ))}
          </div>
        )}
      </section>

      {/* FLOATING + BUTTON */}
      {canPost && (
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          aria-label="Create new post"
          title="Create Post"
          className="fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full bg-[var(--blue)] text-white shadow-xl hover:scale-105 transition-transform grid place-items-center"
        >
          <Plus className="w-6 h-6" />
        </button>
      )}

      {/* CREATE POST MODAL */}
      {composerOpen && canPost && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs grid place-items-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-lg shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-[var(--navy)]">
                {profile.role === "admin" ? "Create Official Post" : "Create Verified Post"}
              </h3>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <textarea
                rows={4}
                required
                maxLength={1500}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Share a career insight, achievement, or industry update..."
                className="w-full border border-slate-200 rounded-xl p-3.5 text-sm outline-none focus:border-[var(--blue)]"
              />

              {preview && (
                <div className="relative inline-block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt="Preview"
                    className="max-h-48 rounded-xl border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setPreview(null);
                    }}
                    className="absolute top-2 right-2 bg-black/70 text-white text-[11px] px-2 py-0.5 rounded-full"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer hover:text-[var(--blue)]">
                  <ImagePlus className="w-4 h-4" />
                  <span>Attach 1 Image (Max 1 MB)</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageChange}
                    className="hidden"
                  />
                </label>

                <button
                  type="submit"
                  disabled={submitting || !content.trim()}
                  className="rc-btn rc-btn-primary !py-2.5 !px-5"
                >
                  <Send className="w-3.5 h-3.5" />
                  {submitting
                    ? "Submitting..."
                    : profile.role === "admin"
                    ? "Publish Immediately"
                    : "Submit for Review"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}