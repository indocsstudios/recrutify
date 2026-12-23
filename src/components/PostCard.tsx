"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Post } from "@/types/database";
import { Heart, BadgeCheck, ShieldCheck } from "lucide-react";
import { useRouter } from "next/navigation";

interface PostCardProps {
  post: Post;
  currentUserId: string | null;
  initialLiked: boolean;
  compact?: boolean;
  // Controlled props for live cross-section sync
  controlledLiked?: boolean;
  controlledLikesCount?: number;
  onToggleLike?: (postId: string) => Promise<void> | void;
  likeBusy?: boolean;
}

export function PostCard({
  post,
  currentUserId,
  initialLiked,
  compact = false,
  controlledLiked,
  controlledLikesCount,
  onToggleLike,
  likeBusy = false,
}: PostCardProps) {
  const router = useRouter();
  const [localLiked, setLocalLiked] = useState(initialLiked);
  const [localLikesCount, setLocalLikesCount] = useState(post.likes_count || 0);
  const [localBusy, setLocalBusy] = useState(false);

  const isControlled = typeof onToggleLike === "function";
  const liked = isControlled ? Boolean(controlledLiked) : localLiked;
  const likesCount = isControlled
    ? (controlledLikesCount ?? post.likes_count ?? 0)
    : localLikesCount;
  const busy = isControlled ? likeBusy : localBusy;

  const authorName =
    post.profiles?.full_name ||
    (post.is_admin_post ? "Recruitify Official" : "Verified Member");
  const authorRole = post.is_admin_post
    ? "Official Recruitify Update"
    : [post.profiles?.job_role, post.profiles?.sector].filter(Boolean).join(" · ") ||
      "Verified Candidate";

  async function handleLikeClick() {
    if (!currentUserId) {
      router.push("/login?next=/posts");
      return;
    }
    if (busy) return;

    if (isControlled && onToggleLike) {
      await onToggleLike(post.id);
      return;
    }

    setLocalBusy(true);
    const supabase = createClient();
    const nextLiked = !localLiked;
    setLocalLiked(nextLiked);
    setLocalLikesCount((c) => (nextLiked ? c + 1 : Math.max(0, c - 1)));

    if (nextLiked) {
      const { error } = await supabase
        .from("post_likes")
        .insert({ post_id: post.id, user_id: currentUserId });
      if (error) {
        setLocalLiked(false);
        setLocalLikesCount((c) => Math.max(0, c - 1));
      }
    } else {
      const { error } = await supabase
        .from("post_likes")
        .delete()
        .eq("post_id", post.id)
        .eq("user_id", currentUserId);
      if (error) {
        setLocalLiked(true);
        setLocalLikesCount((c) => c + 1);
      }
    }
    setLocalBusy(false);
  }

  return (
    <article className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between">
      <div>
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-[var(--blue)] font-extrabold text-sm grid place-items-center shrink-0">
              {authorName.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-bold text-sm text-[var(--navy)]">
                  {authorName}
                </span>
                {post.is_admin_post ? (
                  <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                    <ShieldCheck className="w-3 h-3" /> Official
                  </span>
                ) : (
                  <BadgeCheck className="w-4 h-4 fill-blue-600 text-white" />
                )}
              </div>
              <p className="text-[11px] text-slate-500">{authorRole}</p>
            </div>
          </div>
          <time className="text-[11px] text-slate-400 shrink-0">
            {new Date(post.created_at).toLocaleDateString("en-IN", {
              day: "numeric",
              month: "short",
            })}
          </time>
        </div>

        <p
          className={`text-sm text-slate-700 whitespace-pre-line leading-relaxed ${
            compact ? "line-clamp-5" : ""
          }`}
        >
          {post.content}
        </p>

        {post.image_url && (
          <div className="mt-3 rounded-xl overflow-hidden border border-slate-100 bg-slate-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.image_url}
              alt="Post attachment"
              className={`w-full object-cover ${compact ? "max-h-72" : "max-h-96"}`}
            />
          </div>
        )}
      </div>

      {/* Like-only action bar */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
        <button
          type="button"
          onClick={handleLikeClick}
          disabled={busy}
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
            liked
              ? "bg-rose-50 text-rose-600 border border-rose-200"
              : "bg-slate-50 text-slate-600 border border-slate-200 hover:bg-rose-50 hover:text-rose-600"
          }`}
        >
          <Heart className={`w-4 h-4 ${liked ? "fill-rose-500 text-rose-500" : ""}`} />
          <span>{liked ? "Liked" : "Like"}</span>
          <span className="font-extrabold">· {likesCount}</span>
        </button>

        <span className="text-[11px] text-slate-400 font-medium">
          100% Human Verified Feed
        </span>
      </div>
    </article>
  );
}