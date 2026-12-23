import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const { email } = await request.json();
    if (!email || typeof email !== "string") {
      return NextResponse.json({ exists: false }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const admin = createAdminClient();

    const [{ data: profile }, { data: blacklisted }] = await Promise.all([
      admin.from("profiles").select("id").eq("email", cleanEmail).maybeSingle(),
      admin
        .from("blacklisted_emails")
        .select("email, reason")
        .eq("email", cleanEmail)
        .maybeSingle(),
    ]);

    if (blacklisted) {
      return NextResponse.json({
        exists: false,
        blacklisted: true,
        reason: blacklisted.reason || "This email has been blacklisted by Admin.",
      });
    }

    return NextResponse.json({ exists: Boolean(profile) });
  } catch {
    return NextResponse.json(
      { exists: false, error: "Could not verify email." },
      { status: 500 }
    );
  }
}