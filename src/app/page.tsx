import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PostCard } from "@/components/PostCard";
import { ContactForm } from "@/components/ContactForm";
import type { Job, Post } from "@/types/database";
import { ArrowUpRight, BadgeCheck, Flame, Briefcase } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fetch top 3 approved posts ordered by likes_count DESC
  const { data: topPostsData } = await supabase
    .from("posts")
    .select(
      "*, profiles!posts_author_id_fkey(full_name, job_role, sector, verification_status, role)"
    )
    .eq("status", "approved")
    .order("likes_count", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(10);

  const topPosts = ((topPostsData as unknown as Post[]) || [])
    .filter(
      (p) =>
        p.is_admin_post ||
        p.profiles?.role === "admin" ||
        p.profiles?.verification_status === "verified"
    )
    .slice(0, 3);

  // Fetch user's liked post IDs
  let likedIds = new Set<string>();
  if (user && topPosts.length > 0) {
    const { data: likes } = await supabase
      .from("post_likes")
      .select("post_id")
      .eq("user_id", user.id)
      .in(
        "post_id",
        topPosts.map((p) => p.id)
      );
    likedIds = new Set((likes || []).map((l) => l.post_id));
  }

  // Fetch up to 4 active non-expired jobs for the preview section
  const { data: activeJobsData } = await supabase
    .from("jobs")
    .select("*")
    .eq("is_active", true)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(4);

  const liveJobs = (activeJobsData as Job[]) || [];

  return (
    <div>
      {/* HERO SECTION */}
      <section className="hero" id="home">
        <div className="rc-container grid lg:grid-cols-[1.03fr_0.97fr] items-center gap-12 relative z-10">
          <div>
            <span className="eyebrow">
              <span className="dot" /> 100% Human Verified · Recruitment · Consulting
            </span>
            <h1 className="text-[42px] md:text-[62px] font-extrabold leading-[1.06] text-[var(--navy)] my-5">
              Great people.
              <br />
              <em className="not-italic text-[var(--blue)]">Stronger businesses.</em>
            </h1>
            <p className="text-base text-slate-600 max-w-[510px] mb-7 leading-relaxed">
              We connect ambitious organisations with 100% human-verified job seekers.
              Every candidate profile and community post is reviewed by our team before
              going live.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link className="rc-btn rc-btn-primary" href="/signup">
                Create Verified Profile <span>↗</span>
              </Link>
              <Link className="rc-btn rc-btn-light" href="/jobs">
                Explore Live Jobs <span>→</span>
              </Link>
              <Link className="rc-btn rc-btn-dark" href="/consultant">
                Need a Job Consultant?
              </Link>
            </div>
            <div className="flex items-center gap-3 mt-8 text-xs text-slate-500">
              <div className="flex">
                <span className="w-7 h-7 rounded-full border-2 border-white bg-[#ffe6c7] text-[var(--navy)] font-extrabold text-[10px] grid place-items-center">
                  R
                </span>
                <span className="w-7 h-7 rounded-full border-2 border-white -ml-2 bg-[#dce5ff] text-[var(--navy)] font-extrabold text-[10px] grid place-items-center">
                  F
                </span>
                <span className="w-7 h-7 rounded-full border-2 border-white -ml-2 bg-[#dce5ff] text-[var(--navy)] font-extrabold text-[10px] grid place-items-center">
                  IT
                </span>
                <span className="w-7 h-7 rounded-full border-2 border-white -ml-2 bg-[#d9f4e8] text-emerald-800 font-extrabold text-[10px] grid place-items-center">
                  ✓
                </span>
              </div>
              <span>Blue-tick human verified profiles. Zero spam hiring.</span>
            </div>
          </div>

          <div className="relative min-h-[390px] grid place-items-center">
            <div className="float-tag hidden sm:block top-6 right-0">
              <span className="inline-grid place-items-center bg-[#e6edff] text-[var(--blue)] w-7 h-7 rounded-lg mr-2">
                ✓
              </span>
              100% Human Verified
              <span className="block text-slate-500 font-medium mt-1">
                Every profile checked manually
              </span>
            </div>

            <div className="art-card">
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-[15px] font-extrabold text-[var(--navy)]">
                  Verified Talent Matchboard
                </h3>
                <span className="bg-[#e4f8ed] text-[#178354] px-2.5 py-1 rounded-full text-[10px] font-extrabold">
                  ● BLUE TICK LIVE
                </span>
              </div>

              {[
                { init: "AK", bg: "bg-[#e5ebff] text-[#2845a6]", title: "Business & Growth", sub: "Leadership · FMCG · Startups" },
                { init: "SM", bg: "bg-[#ffeddb] text-[#9c5a18]", title: "Technology & Product", sub: "IT · Digital · Transformation" },
                { init: "RV", bg: "bg-[#ddf5eb] text-[#197b5a]", title: "Operations & Experience", sub: "Aviation · Real Estate · Corporate" },
              ].map((row) => (
                <div
                  key={row.init}
                  className="flex items-center gap-3 py-3 border-b border-slate-100 last:border-0"
                >
                  <div className={`w-11 h-11 rounded-xl grid place-items-center font-extrabold text-sm ${row.bg}`}>
                    {row.init}
                  </div>
                  <div className="flex-1">
                    <b className="text-xs text-[var(--navy)] flex items-center gap-1">
                      {row.title}
                      <BadgeCheck className="w-3.5 h-3.5 fill-blue-600 text-white" />
                    </b>
                    <small className="text-[10px] text-slate-500 block mt-0.5">
                      {row.sub}
                    </small>
                  </div>
                  <span className="text-[11px] font-extrabold text-emerald-700">
                    Verified
                  </span>
                </div>
              ))}

              <div className="flex items-center justify-between bg-[#f6f8fc] rounded-xl p-3.5 mt-4">
                <div>
                  <b className="text-xs text-[var(--navy)] block">
                    Better fit. Faster hiring.
                  </b>
                  <small className="text-[10px] text-slate-500">
                    Pre-vetted resumes ready for businesses
                  </small>
                </div>
                <ArrowUpRight className="w-5 h-5 text-[var(--blue)]" />
              </div>
            </div>

            <div className="float-tag hidden sm:block bottom-5 left-0">
              <span className="inline-grid place-items-center bg-[#e6edff] text-[var(--blue)] w-7 h-7 rounded-lg mr-2">
                ◎
              </span>
              Direct Shortlisting
              <span className="block text-slate-500 font-medium mt-1">
                Queue → Verified → Hired
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* STATS BAR */}
      <section className="py-7 border-b border-slate-200 bg-white">
        <div className="rc-container grid grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            { t: "100% Verified", s: "Manual human review for every profile" },
            { t: "Multi-sector", s: "FMCG, IT, Aviation, Real Estate & more" },
            { t: "Blue-Tick Trust", s: "Businesses receive vetted shortlists" },
            { t: "Curated Roles", s: "Profile-matched active job listings" },
          ].map((st, idx) => (
            <div
              key={st.t}
              className={`px-3 ${idx < 3 ? "lg:border-r lg:border-slate-200" : ""}`}
            >
              <b className="text-xl font-extrabold text-[var(--navy)] block">{st.t}</b>
              <span className="text-xs text-slate-500 mt-1 block">{st.s}</span>
            </div>
          ))}
        </div>
      </section>

      {/* TOP COMMUNITY POSTS SECTION (Synced with Posts Tab) */}
      <section className="py-20 bg-[#f7f9fd] border-b border-slate-200" id="top-posts">
        <div className="rc-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-9">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--blue)] mb-2">
                <Flame className="w-4 h-4 text-[var(--orange)]" /> Top Verified Posts
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)]">
                Most-liked updates from our verified community.
              </h2>
            </div>
            <Link href="/posts" className="rc-btn rc-btn-light shrink-0">
              View all posts →
            </Link>
          </div>

          {topPosts.length > 0 ? (
            <div className="grid md:grid-cols-3 gap-5">
              {topPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUserId={user?.id || null}
                  initialLiked={likedIds.has(post.id)}
                  compact
                />
              ))}
            </div>
          ) : (
            <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center">
              <p className="text-sm text-slate-600 font-medium">
                Verified community posts will appear here once approved by the Recruitify admin team.
              </p>
              <Link href="/posts" className="rc-btn rc-btn-primary mt-4">
                Explore Posts Feed ↗
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* LIVE JOBS PREVIEW */}
      <section className="py-20 bg-white" id="jobs">
        <div className="rc-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-9">
            <div>
              <div className="text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--blue)] mb-2">
                Recruitify Talent Network
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)]">
                Latest active openings.
              </h2>
              <p className="text-sm text-slate-500 mt-2">
                Only active, admin-curated roles. Get your profile blue-tick verified to apply in 1 click.
              </p>
            </div>
            <Link href="/jobs" className="rc-btn rc-btn-primary shrink-0">
              Browse & Filter All Jobs ↗
            </Link>
          </div>

          {liveJobs.length > 0 ? (
            <div className="grid md:grid-cols-2 gap-4">
              {liveJobs.map((job) => (
                <div
                  key={job.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex items-start justify-between gap-4 hover:border-blue-300 transition-colors"
                >
                  <div className="flex gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-[var(--blue)] grid place-items-center font-extrabold text-sm shrink-0">
                      <Briefcase className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-base text-[var(--navy)]">
                        {job.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {job.sector} · {job.location} · {job.job_type}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-3">
                        {(job.tags || []).slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="bg-slate-100 text-slate-600 text-[10px] font-bold px-2.5 py-1 rounded-full"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <Link
                    href="/jobs"
                    className="rc-btn rc-btn-primary !py-2 !px-3.5 !text-xs shrink-0"
                  >
                    View ↗
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-10 text-center">
              <p className="text-sm text-slate-600">
                New openings are added daily by the Recruitify admin team. Create & verify your profile now so you are ready to apply!
              </p>
              <Link href="/signup" className="rc-btn rc-btn-primary mt-4">
                Create Candidate Profile ↗
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* SERVICES */}
      <section className="py-20 bg-[#f7f9fd]" id="services">
        <div className="rc-container">
          <div className="max-w-[650px] mx-auto text-center mb-12">
            <div className="text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--blue)] mb-2">
              What we do
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)]">
              Talent solutions for your next stage of growth.
            </h2>
            <p className="text-sm text-slate-500 mt-3">
              Flexible recruitment and consulting support, backed by human verification.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { icon: "⌕", title: "Permanent Recruitment", desc: "Find human-verified people who bring the right skills, mindset and potential to grow with your organisation." },
              { icon: "♙", title: "Executive Search", desc: "Discreet, considered search for senior leaders and business-critical positions." },
              { icon: "⇄", title: "Contract & Project Staffing", desc: "Build capacity for projects, changing workloads and specialist requirements with flexible talent." },
              { icon: "⌘", title: "IT & Digital Talent", desc: "Connect with technology professionals across engineering, product, data and digital transformation." },
              { icon: "◎", title: "Recruitment Consulting", desc: "Practical support to sharpen role briefs, hiring processes and candidate assessment." },
              { icon: "↗", title: "Career Connections", desc: "Help verified professionals discover curated roles matching their exact career profile." },
            ].map((srv) => (
              <article
                key={srv.title}
                className="bg-white border border-slate-200 rounded-2xl p-7 hover:-translate-y-1 transition-all hover:shadow-lg"
              >
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-[var(--blue)] grid place-items-center text-xl mb-5">
                  {srv.icon}
                </div>
                <h3 className="text-lg font-extrabold text-[var(--navy)] mb-2">
                  {srv.title}
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed mb-4">
                  {srv.desc}
                </p>
                <Link href="#contact" className="text-xs font-extrabold text-[var(--blue)]">
                  Discuss a role ↗
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* INDUSTRIES */}
      <section className="py-20 industries-bg" id="industries">
        <div className="rc-container relative z-10">
          <div className="max-w-[650px] mx-auto text-center mb-12">
            <div className="text-[11px] font-extrabold uppercase tracking-[2px] text-[#aebfff] mb-2">
              Where we work
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white">
              Industry insight. Relevant connections.
            </h2>
            <p className="text-sm text-[#b6c4d7] mt-3">
              Our multi-sector approach helps us understand the context behind the job—not just the job description.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              { icon: "▤", t: "FMCG & Consumer", d: "Sales, marketing, supply chain" },
              { icon: "✈", t: "Airlines & Aviation", d: "Operations, service, leadership" },
              { icon: "✳", t: "Startups & Scale-ups", d: "Build teams for the next chapter" },
              { icon: "⌂", t: "Real Estate", d: "Commercial, sales, project roles" },
              { icon: "▦", t: "Corporate & Professional", d: "Business, finance, people, operations" },
              { icon: "⌘", t: "IT & Technology", d: "Product, engineering, digital" },
            ].map((ind) => (
              <div
                key={ind.t}
                className="border border-white/15 rounded-xl p-5 flex items-center gap-4 bg-white/5 hover:bg-white/10 transition-colors"
              >
                <span className="w-11 h-11 rounded-xl bg-white/10 grid place-items-center text-lg shrink-0">
                  {ind.icon}
                </span>
                <div>
                  <b className="text-sm block">{ind.t}</b>
                  <small className="text-xs text-[#aebdd0]">{ind.d}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PROCESS */}
      <section className="py-20 bg-[#f5f7fb]" id="approach">
        <div className="rc-container">
          <div className="max-w-[650px] mx-auto text-center mb-12">
            <div className="text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--blue)] mb-2">
              How Recruitify works
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)]">
              Human verification from day one.
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { n: "STEP 01", t: "Register & Upload CV", d: "Verify your email, fill in your profile details and upload your PDF resume." },
              { n: "STEP 02", t: "Human Review Queue", d: "Track your live queue position while our verification team checks your credentials." },
              { n: "STEP 03", t: "Blue-Tick Unlocked", d: "Get your Blue Tick to apply for profile-matched jobs and publish community posts." },
              { n: "STEP 04", t: "Shortlist & Hire", d: "Track shortlist updates live in your profile while businesses receive curated dossiers." },
            ].map((step) => (
              <article key={step.n} className="bg-white border border-slate-200 rounded-2xl p-6">
                <span className="inline-block text-[11px] font-extrabold text-[var(--blue)] bg-[#e9efff] px-2.5 py-1 rounded-lg mb-5">
                  {step.n}
                </span>
                <h3 className="text-base font-extrabold text-[var(--navy)] mb-2">{step.t}</h3>
                <p className="text-xs text-slate-500 leading-relaxed">{step.d}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 cta-bg">
        <div className="rc-container flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div>
            <h2 className="text-3xl md:text-4xl font-extrabold max-w-[650px]">
              Your next great hire—or next career move—starts here.
            </h2>
            <p className="text-sm text-blue-100 mt-2">
              Need personalized 1-on-1 guidance? Reach our job consultant directly on WhatsApp.
            </p>
          </div>
          <Link href="/consultant" className="rc-btn bg-white text-[var(--navy)] shrink-0">
            Talk to a Job Consultant ↗
          </Link>
        </div>
      </section>

      {/* CONTACT SECTION */}
      <section className="py-20 bg-white" id="contact">
        <div className="rc-container grid lg:grid-cols-[0.8fr_1.2fr] gap-12 items-start">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-[2px] text-[var(--blue)] mb-2">
              Get in touch
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[var(--navy)] mb-4">
              Let’s find the right fit.
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              Whether you are a business hiring human-verified talent or a candidate exploring
              opportunities, send us a message directly.
            </p>

            <div className="space-y-5 mt-7">
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[var(--blue)] grid place-items-center shrink-0">
                  ✉
                </div>
                <div>
                  <b className="text-xs text-[var(--navy)] block">Email Recruitify</b>
                  <a href="mailto:director@recruitify.in" className="text-xs text-slate-500 hover:text-[var(--blue)]">
                    director@recruitify.in
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 grid place-items-center shrink-0">
                  ↗
                </div>
                <div>
                  <b className="text-xs text-[var(--navy)] block">Connect with us</b>
                  <a
                    href="https://www.linkedin.com/company/recruitify-in/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-slate-500 hover:text-[var(--blue)]"
                  >
                    Recruitify on LinkedIn
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 grid place-items-center shrink-0">
                  ⌂
                </div>
                <div>
                  <b className="text-xs text-[var(--navy)] block">Part of Pooldory.com</b>
                  <a
                    href="https://pooldory.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-slate-500 hover:text-[var(--blue)]"
                  >
                    Visit Pooldory.com ↗
                  </a>
                </div>
              </div>
            </div>
          </div>

          <ContactForm />
        </div>
      </section>
    </div>
  );
}
