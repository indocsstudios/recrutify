import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const { email } = await request.json();
    if (!email || typeof email !== "string") {
      return NextResponse.json({ blacklisted: false });
    }

    const admin = createAdminClient();
    const { data } = await admin
      .from("blacklisted_emails")
      .select("email, reason")
      .eq("email", email.trim().toLowerCase())
      .maybeSingle();

    if (data) {
      return NextResponse.json({
        blacklisted: true,
        reason: data.reason || "This email has been blacklisted by Recruitify Admin.",
      });
    }

    return NextResponse.json({ blacklisted: false });
  } catch {
    return NextResponse.json({ blacklisted: false });
  }
}
