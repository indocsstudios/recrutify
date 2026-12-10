# Recruitify — 100% Human-Verified Recruitment Portal

Full-stack **Next.js 15 (App Router) + Supabase (Free Tier) + Brevo SMTP + Vercel** web portal for Recruitify (a unit of Pooldory.com).

## Features Included
- **Home Page (`/`)**: Built from the Recruitify visual layout with dynamic branding, live Top Community Posts, active Jobs preview, and Brevo-powered Contact Form.
- **Email-Verified Auth & OTP Password Reset**: Mandatory email verification on signup, Email Blacklist guard, and 6-digit OTP password reset flow (`/reset-password`).
- **Human Verification Queue (`/profile`)**:
  - PDF Resume upload (strictly capped at **2 MB**).
  - Live **Queue Position #** + **Gray Tick** while pending.
  - **Blue Tick** once verified by Admin.
  - **Red Rejection Alert** with Admin's reason + **Rejection Appeal Chat** (with Admin option to reply, block messages, or blacklist email).
  - Live **"My Applications"** tracker (`Applied` / `Shortlisted` / `Rejected`).
- **Profile-Matched Jobs (`/jobs`)**:
  - Admin manually lists jobs with an **Auto-Expiry Date/Time** (expired jobs auto-hide from users and move to Admin's Expired tab for 1-click renewal).
  - Automatically defaults to jobs matching the candidate's profile sector + full keyword/sector/location filters.
  - Unverified users cannot click Apply; verified users apply in 1 click.
- **Bulk Shortlisted PDF Export**:
  - Admin can download a single merged PDF dossier containing all shortlisted candidates' profile summaries **plus their uploaded PDF resumes** for any job (`/api/admin/export-shortlisted`).
- **100% Moderated Social Posts (`/posts`)**:
  - Verified users submit posts (max **1 image**, **1 MB** limit) into Admin's approval queue; Admin can also publish Official Posts directly.
  - Like-only engagement (no comments, no dislikes). Top liked posts automatically display on both `/posts` and the Home Page `/`.
- **Job Consultant Tab (`/consultant`)**:
  - Dynamic WhatsApp direct-connect page configurable from the Admin Panel.
- **Dynamic Theme & Branding Controls (`/admin` → Site Theme & WhatsApp)**:
  - Change logo, primary/navy/accent colors, font family, and WhatsApp consultant number live without redeploying.

---

## Quick Setup Guide

### 1. Install Dependencies
```bash
npm install
```

### 2. Setup Supabase (Free Tier)
1. Create a new project at [supabase.com](https://supabase.com).
2. Go to **SQL Editor** → paste the entire contents of `supabase/schema.sql` → click **Run**.
3. Go to **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000` (update to your Vercel URL after deploying)
   - **Redirect URLs**: add `http://localhost:3000/auth/callback` and `https://your-domain.vercel.app/auth/callback`
4. **Enable Brevo SMTP in Supabase Auth (Important for Email Verification & OTP):**
   - Go to **Authentication → SMTP Settings** → toggle **Enable Custom SMTP**.
   - Host: `smtp-relay.brevo.com` | Port: `587` | User: your Brevo login email | Password: your Brevo SMTP key.
   - Ensure **Confirm email** is enabled under **Authentication → Providers → Email**.
5. **Enable 6-Digit OTP in Password Reset Email Template:**
   - Go to **Authentication → Email Templates → Reset Password**.
   - Update the email body to display the OTP code clearly:
     ```html
     <h2>Reset your Recruitify password</h2>
     <p>Enter this 6-digit OTP code on the reset password screen:</p>
     <h1 style="letter-spacing: 6px;">{{ .Token }}</h1>
     ```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` and fill in your Supabase & Brevo credentials:
```bash
cp .env.example .env.local
```

### 4. Make Yourself the First Admin
1. Run `npm run dev`, open `http://localhost:3000/signup`, sign up with your admin email, and verify the email link.
2. In Supabase **SQL Editor**, run:
```sql
update public.profiles
set role = 'admin', verification_status = 'verified', profile_completed = true
where email = 'your-admin-email@example.com';
```
3. Refresh the site — **Admin Panel** will appear in your top navbar!

### 5. Deploy to Vercel
1. Push this folder to GitHub and import into [vercel.com](https://vercel.com).
2. Add all environment variables from `.env.example` in Vercel Project Settings.
3. Update `NEXT_PUBLIC_SITE_URL` and Supabase Redirect URLs to your live Vercel domain.
