"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { SiteSettings, Profile } from "@/types/database";
import { Menu, X, ShieldCheck, LogOut, UserCircle2, BadgeCheck } from "lucide-react";

interface NavbarProps {
  settings: SiteSettings;
  profile: Profile | null;
}

export function Navbar({ settings, profile }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

 const navItems = [
    ...(!profile ? [{ href: "/", label: "Home" }] : []),
    ...(profile?.role !== "admin" ? [{ href: "/jobs", label: "Jobs" }] : []),
    { href: "/posts", label: "Posts" },
    { href: "/consultant", label: "Consultant" },
    ...(profile && profile.role !== "admin"
      ? [{ href: "/profile", label: "My Profile" }]
      : []),
    ...(profile?.role === "admin"
      ? [{ href: "/admin", label: "Admin Panel" }]
      : []),
  ];

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200/80">
      <div className="topline">
        <div className="rc-container">
          <span>
            <strong>Recruitify</strong> · A unit of Pooldory.com · 100% Human Verified Talent Network
          </span>
          <span>People-first hiring. Business-first thinking.</span>
        </div>
      </div>

      <header className="rc-container rc-nav">
        <Link className="brand" href="/">
          <span className="brandmark">
            {settings.logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={settings.logo_url}
                alt={settings.brand_name}
                className="w-full h-full object-cover"
              />
            ) : (
              "r."
            )}
          </span>
          <span>
            {settings.brand_name}
            <small>{settings.brand_tagline}</small>
          </span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6 text-[13px] font-bold text-slate-600">
          {navItems.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={`transition-colors flex items-center gap-1.5 ${
                  active ? "text-[var(--blue)]" : "hover:text-[var(--blue)]"
                }`}
              >
                {item.href === "/admin" && <ShieldCheck className="w-4 h-4" />}
                {item.label}
              </Link>
            );
          })}

          {profile ? (
            <div className="flex items-center gap-3 pl-2 border-l border-slate-200">
              <Link
                href={profile.role === "admin" ? "/admin" : "/profile"}
                className="flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-[var(--blue)]"
              >
                <UserCircle2 className="w-4 h-4" />
                <span className="max-w-[120px] truncate">
                  {profile.full_name || profile.email}
                </span>
                {profile.verification_status === "verified" && (
                  <BadgeCheck className="w-4 h-4 fill-blue-600 text-white shrink-0" />
                )}
              </Link>
              <button
                onClick={handleLogout}
                className="rc-btn rc-btn-light !py-2 !px-3 text-xs"
                title="Sign out"
              >
                <LogOut className="w-3.5 h-3.5" />
                Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 pl-2">
              <Link href="/login" className="rc-btn rc-btn-light !py-2.5 !px-4">
                Login
              </Link>
              <Link href="/signup" className="rc-btn rc-btn-primary !py-2.5 !px-4">
                Join Recruitify ↗
              </Link>
            </div>
          )}
        </nav>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-700"
          onClick={() => setOpen(!open)}
          aria-label="Toggle Menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Dropdown */}
      {open && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-4 space-y-3">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className="block py-2 text-sm font-bold text-slate-700 hover:text-[var(--blue)]"
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
            {profile ? (
              <button
                onClick={handleLogout}
                className="rc-btn rc-btn-light w-full justify-center"
              >
                <LogOut className="w-4 h-4" /> Logout
              </button>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="rc-btn rc-btn-light w-full justify-center"
                >
                  Login
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setOpen(false)}
                  className="rc-btn rc-btn-primary w-full justify-center"
                >
                  Join Recruitify ↗
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
