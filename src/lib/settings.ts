import { createClient } from "@/lib/supabase/server";
import type { SiteSettings } from "@/types/database";

export const DEFAULT_SETTINGS: SiteSettings = {
  id: 1,
  brand_name: "recruitify",
  brand_tagline: "TALENT & CONSULTING",
  logo_url: null,
  primary_color: "#2457e6",
  navy_color: "#11243a",
  accent_color: "#f4a640",
  font_family: "DM Sans",
  consultant_whatsapp: "919876543210",
  consultant_message:
    "Hi Recruitify team, I would like to connect with a job consultant.",
};

export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (error || !data) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...data };
  } catch {
    return DEFAULT_SETTINGS;
  }
}
