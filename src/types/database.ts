export const SECTORS = [
  "FMCG & Consumer",
  "Airlines & Aviation",
  "Startups & Scale-ups",
  "Real Estate",
  "Corporate & Professional",
  "IT & Technology",
] as const;

export const LOCATIONS = [
  "Gurugram",
  "Delhi NCR",
  "Mumbai",
  "Bengaluru",
  "Hyderabad",
  "Pune",
  "Remote",
] as const;

export const FONT_OPTIONS = [
  "DM Sans",
  "Inter",
  "Poppins",
  "Plus Jakarta Sans",
] as const;

export interface SiteSettings {
  id: number;
  brand_name: string;
  brand_tagline: string;
  logo_url: string | null;
  primary_color: string;
  navy_color: string;
  accent_color: string;
  font_family: string;
  consultant_whatsapp: string;
  consultant_message: string;
  updated_at?: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  sector: string;
  job_role: string;
  experience_years: number;
  location: string;
  skills: string[];
  bio: string;
  resume_path: string | null;
  resume_filename: string | null;
  role: "user" | "admin";
  profile_completed: boolean;
  verification_status: "pending" | "verified" | "rejected";
  rejection_reason: string | null;
  is_messaging_blocked: boolean;
  created_at: string;
  updated_at: string;
}

export interface RejectionAppeal {
  id: string;
  user_id: string;
  sender_role: "user" | "admin";
  message: string;
  created_at: string;
}

export interface Job {
  id: string;
  title: string;
  company_label: string;
  sector: string;
  location: string;
  job_type: string;
  salary_range: string;
  tags: string[];
  description: string;
  expires_at: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

export interface JobApplication {
  id: string;
  job_id: string;
  user_id: string;
  status: "applied" | "shortlisted" | "rejected";
  applied_at: string;
  updated_at: string;
  jobs?: Job;
  profiles?: Profile;
}

export interface Post {
  id: string;
  author_id: string;
  content: string;
  image_url: string | null;
  status: "pending" | "approved" | "rejected";
  rejection_reason: string | null;
  likes_count: number;
  is_admin_post: boolean;
  created_at: string;
  profiles?: {
    full_name: string;
    job_role: string;
    sector: string;
    verification_status: "pending" | "verified" | "rejected";
    role: "user" | "admin";
  };
}

export interface AdminNotification {
  id: string;
  type: "new_profile" | "new_post" | "new_application" | "appeal_message";
  reference_id: string | null;
  message: string;
  is_read: boolean;
  created_at: string;
}
