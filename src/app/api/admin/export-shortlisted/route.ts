import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Profile, Job } from "@/types/database";

function sanitizePdfText(str: string): string {
  return (str || "").replace(/[^ -~]/g, " ");
}

export async function GET(request: Request) {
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

    const { searchParams } = new URL(request.url);
    const jobId = searchParams.get("jobId");
    if (!jobId) {
      return NextResponse.json({ error: "jobId is required" }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: jobData } = await admin
      .from("jobs")
      .select("*")
      .eq("id", jobId)
      .single();

    if (!jobData) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    const job = jobData as Job;

    const { data: appsData } = await admin
      .from("job_applications")
      .select("*, profiles(*)")
      .eq("job_id", jobId)
      .eq("status", "shortlisted")
      .order("applied_at", { ascending: true });

    const shortlisted = (appsData || []) as unknown as Array<{
      id: string;
      applied_at: string;
      profiles: Profile;
    }>;

    if (shortlisted.length === 0) {
      return NextResponse.json(
        { error: "No shortlisted candidates found for this job." },
        { status: 400 }
      );
    }

    const mergedPdf = await PDFDocument.create();
    const fontBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
    const fontReg = await mergedPdf.embedFont(StandardFonts.Helvetica);

    const navy = rgb(0.067, 0.141, 0.227);
    const blue = rgb(0.141, 0.341, 0.902);
    const muted = rgb(0.39, 0.44, 0.52);

    // 1. COVER / SUMMARY PAGE
    const cover = mergedPdf.addPage([595.28, 841.89]); // A4
    let y = 785;

    cover.drawRectangle({
      x: 0,
      y: 745,
      width: 595.28,
      height: 97,
      color: navy,
    });

    cover.drawText("RECRUITIFY — SHORTLISTED CANDIDATES DOSSIER", {
      x: 42,
      y: 798,
      size: 16,
      font: fontBold,
      color: rgb(1, 1, 1),
    });

    cover.drawText("100% Human-Verified Candidate Pack (A unit of Pooldory.com)", {
      x: 42,
      y: 774,
      size: 10,
      font: fontReg,
      color: rgb(0.8, 0.87, 0.96),
    });

    y = 708;
    cover.drawText(`Role: ${sanitizePdfText(job.title)}`, {
      x: 42,
      y,
      size: 14,
      font: fontBold,
      color: navy,
    });
    y -= 20;
    cover.drawText(
      `Sector: ${sanitizePdfText(job.sector)}  |  Location: ${sanitizePdfText(job.location)}  |  Shortlisted: ${shortlisted.length}`,
      { x: 42, y, size: 10, font: fontReg, color: muted }
    );
    y -= 16;
    cover.drawText(`Generated on: ${new Date().toLocaleDateString("en-IN")}`, {
      x: 42,
      y,
      size: 9,
      font: fontReg,
      color: muted,
    });

    y -= 32;
    cover.drawText("Shortlisted Candidates Overview:", {
      x: 42,
      y,
      size: 12,
      font: fontBold,
      color: blue,
    });
    y -= 22;

    shortlisted.forEach((item, idx) => {
      if (y < 70) return;
      const p = item.profiles;
      const line = `${idx + 1}. ${sanitizePdfText(p.full_name || p.email)} — ${sanitizePdfText(
        p.job_role || "Candidate"
      )} (${p.experience_years || 0} yrs) | ${sanitizePdfText(p.location || "")} | ${sanitizePdfText(
        p.phone || p.email
      )}`;
      cover.drawText(line.slice(0, 95), {
        x: 42,
        y,
        size: 9.5,
        font: fontReg,
        color: navy,
      });
      y -= 18;
    });

    // 2. INDIVIDUAL PROFILE SHEET + MERGED RESUME PDF PER SHORTLISTED CANDIDATE
    for (let i = 0; i < shortlisted.length; i++) {
      const p = shortlisted[i].profiles;
      const page = mergedPdf.addPage([595.28, 841.89]);
      let cy = 790;

      page.drawText(`CANDIDATE #${i + 1} — HUMAN VERIFIED`, {
        x: 42,
        y: cy,
        size: 10,
        font: fontBold,
        color: blue,
      });
      cy -= 24;

      page.drawText(sanitizePdfText(p.full_name || p.email), {
        x: 42,
        y: cy,
        size: 18,
        font: fontBold,
        color: navy,
      });
      cy -= 20;

      page.drawText(
        `${sanitizePdfText(p.job_role || "Professional")}  |  ${sanitizePdfText(p.sector)}  |  ${p.experience_years || 0} Years Exp`,
        { x: 42, y: cy, size: 11, font: fontReg, color: muted }
      );
      cy -= 28;

      const fields = [
        ["Email", p.email],
        ["Phone", p.phone || "N/A"],
        ["Location", p.location || "N/A"],
        ["Skills", (p.skills || []).join(", ") || "N/A"],
        ["Summary", p.bio || "N/A"],
      ];

      for (const [label, val] of fields) {
        page.drawText(`${label}:`, { x: 42, y: cy, size: 10, font: fontBold, color: navy });
        const cleanVal = sanitizePdfText(String(val));
        const chunks = cleanVal.match(/.{1,82}/g) || [""];
        for (const chunk of chunks.slice(0, 6)) {
          page.drawText(chunk, { x: 115, y: cy, size: 10, font: fontReg, color: muted });
          cy -= 15;
        }
        cy -= 8;
      }

      // Append candidate's uploaded PDF resume directly after their summary page
      if (p.resume_path) {
        try {
          const { data: blob } = await admin.storage.from("resumes").download(p.resume_path);
          if (blob) {
            const bytes = await blob.arrayBuffer();
            const resumeDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
            const copiedPages = await mergedPdf.copyPages(resumeDoc, resumeDoc.getPageIndices());
            copiedPages.forEach((cp) => mergedPdf.addPage(cp));
          }
        } catch {
          page.drawText("Note: Attached resume PDF could not be merged automatically.", {
            x: 42,
            y: Math.max(60, cy - 20),
            size: 9,
            font: fontReg,
            color: rgb(0.75, 0.2, 0.2),
          });
        }
      }
    }

    const pdfBytes = await mergedPdf.save();
    const safeTitle = job.title.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Recruitify_Shortlisted_${safeTitle}.pdf"`,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate PDF" },
      { status: 500 }
    );
  }
}
