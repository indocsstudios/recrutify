import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: me } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (me?.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { userId, email, reason } = await request.json();
    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const admin = createAdminClient();
    const cleanEmail = email.trim().toLowerCase();

    // 1. Add email to blacklisted_emails
    await admin.from("blacklisted_emails").upsert({
      email: cleanEmail,
      reason: reason || "Blacklisted by Recruitify Admin",
    });

    // 2. Mark profile rejected & block messaging
    if (userId) {
      await admin
        .from("profiles")
        .update({
          verification_status: "rejected",
          rejection_reason: reason || "Account blacklisted by Admin.",
          is_messaging_blocked: true,
        })
        .eq("id", userId);

      // 3. Ban user in Supabase Auth so existing sessions cannot be used
      await admin.auth.admin.updateUserById(userId, {
        ban_duration: "876000h",
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Blacklist action failed" },
      { status: 500 }
    );
  }
}
