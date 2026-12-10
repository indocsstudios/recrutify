"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PostCard } from "@/components/PostCard";
import type { Post, Profile } from "@/types/database";
import { Flame, ImagePlus, Send, Lock, Clock } from "lucide-react";

const MAX_IMAGE_BYTES = 1 * 1024 * 1024; // 1 MB

interface PostsFeedProps {
  topPosts: Post[];
  allPosts: Post[];
  myPendingPosts: Post[];
  profile: Profile | null;
  likedPostIds: string[];
}

export function PostsFeed({
  topPosts,
  allPosts,
  myPendingPosts,
  profile,
  likedPostIds,
}: PostsFeedProps) {
  const router = useRouter();
  const likedSet = new Set(likedPostIds);

  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const canPost =
    profile && (profile.verification_status === "verified" || profile.role === "admin");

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
    if (!canPost || !content.trim()) return;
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

  return (
    <div className="space-y-10">
      {/* CREATE POST COMPOSER */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <h2 className="text-base font-extrabold text-[var(--navy)] mb-3">
          Share with the Recruitify Network
        </h2>

        {!profile ? (
          <p className="text-xs text-slate-500">
            <a href="/login?next=/posts" className="text-[var(--blue)] font-bold underline">
              Login
            </a>{" "}
            to like posts or submit your own once verified.
          </p>
        ) : !canPost ? (
          <div className="flex items-center gap-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 p-3.5 rounded-xl">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              Only <strong>Blue-Tick Verified</strong> users can create posts. Every user post is also reviewed by Admin before going live.
            </span>
          </div>
        ) : (
          <form onSubmit={handleCreatePost} className="space-y-3">
            {feedback && (
              <div
                className={`p-3 rounded-xl text-xs font-semibold ${
                  feedback.type === "ok"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                {feedback.text}
              </div>
            )}

            <textarea
              rows={3}
              required
              maxLength={1500}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Share a career insight, achievement, or industry update... (No comments, like-only verified feed)"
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

            <div className="flex flex-wrap items-center justify-between gap-3">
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
                  : "Submit for Admin Approval"}
              </button>
            </div>
          </form>
        )}

        {/* User's Own Pending Posts */}
        {myPendingPosts.length > 0 && (
          <div className="mt-5 pt-4 border-t border-slate-100 space-y-2">
            <h3 className="text-xs font-extrabold text-slate-500 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" /> Your posts awaiting Admin review ({myPendingPosts.length})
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
      </section>

      {/* TOP POSTS SECTION */}
      {topPosts.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-4">
            <Flame className="w-5 h-5 text-[var(--orange)]" />
            <h2 className="text-xl font-extrabold text-[var(--navy)]">
              Top Posts (Most Liked)
            </h2>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {topPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={profile?.id || null}
                initialLiked={likedSet.has(post.id)}
                compact
              />
            ))}
          </div>
        </section>
      )}

      {/* ALL APPROVED POSTS FEED */}
      <section>
        <h2 className="text-xl font-extrabold text-[var(--navy)] mb-4">
          Latest Verified Posts
        </h2>
        {allPosts.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-12 text-center text-sm text-slate-500">
            No approved posts yet. Verified users can submit the first one above!
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-5">
            {allPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                currentUserId={profile?.id || null}
                initialLiked={likedSet.has(post.id)}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
