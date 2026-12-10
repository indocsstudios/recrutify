import { NextResponse } from "next/server";
import { sendBrevoEmail } from "@/lib/mailer";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, phone, type, sector, message } = body;

    if (!name || !email || !type) {
      return NextResponse.json(
        { error: "Name, email, and enquiry type are required." },
        { status: 400 }
      );
    }

    const to =
      process.env.BREVO_ADMIN_TO_EMAIL ||
      process.env.BREVO_FROM_EMAIL ||
      "director@recruitify.in";

    const formattedMessage = String(message || "No message").replace(/\r?\n/g, "<br/>");

    await sendBrevoEmail({
      to,
      replyTo: email,
      subject: `Recruitify Website Enquiry — ${type} (${name})`,
      html: `
        <div style="font-family: sans-serif; line-height: 1.6; color: #11243a;">
          <h2>New Recruitify Enquiry</h2>
          <p><strong>Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Phone:</strong> ${phone || "Not provided"}</p>
          <p><strong>Type:</strong> ${type}</p>
          <p><strong>Industry:</strong> ${sector || "Not specified"}</p>
          <hr />
          <p><strong>Message:</strong><br/>${formattedMessage}</p>
        </div>
      `,
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send email." },
      { status: 500 }
    );
  }
}