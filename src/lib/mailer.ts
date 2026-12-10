import nodemailer from "nodemailer";

export function createBrevoTransporter() {
  return nodemailer.createTransport({
    host: process.env.BREVO_SMTP_HOST || "smtp-relay.brevo.com",
    port: Number(process.env.BREVO_SMTP_PORT || 587),
    secure: false,
    auth: {
      user: process.env.BREVO_SMTP_USER,
      pass: process.env.BREVO_SMTP_PASS,
    },
  });
}

export async function sendBrevoEmail({
  to,
  subject,
  html,
  replyTo,
}: {
  to: string;
  subject: string;
  html: string;
  replyTo?: string;
}) {
  if (!process.env.BREVO_SMTP_USER || !process.env.BREVO_SMTP_PASS) {
    throw new Error("Brevo SMTP credentials are not configured in environment variables.");
  }

  const transporter = createBrevoTransporter();
  return transporter.sendMail({
    from: `"Recruitify" <${process.env.BREVO_FROM_EMAIL || process.env.BREVO_SMTP_USER}>`,
    to,
    replyTo,
    subject,
    html,
  });
}
