import type { Metadata } from "next";
import "./globals.css";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import type { Profile } from "@/types/database";

export const metadata: Metadata = {
  title: "Recruitify | Human-Verified Talent & Recruitment Network",
  description:
    "Recruitify, a unit of Pooldory.com — 100% human-verified job seekers, curated roles and talent consulting across FMCG, aviation, startups, real estate, corporate and IT sectors.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getSiteSettings();
  let profile: Profile | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .single();
      profile = (data as Profile) || null;
    }
  } catch {
    profile = null;
  }

  const fontQuery = settings.font_family.replace(/ /g, "+");

  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href={`https://fonts.googleapis.com/css2?family=${fontQuery}:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap`}
          rel="stylesheet"
        />
        <style>{`
          :root {
            --blue: ${settings.primary_color};
            --navy: ${settings.navy_color};
            --orange: ${settings.accent_color};
            --font-body: '${settings.font_family}';
          }
        `}</style>
      </head>
      <body className="min-h-screen flex flex-col">
        <Navbar settings={settings} profile={profile} />
        <main className="flex-1">{children}</main>
        <Footer settings={settings} />
      </body>
    </html>
  );
}
