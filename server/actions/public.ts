"use server";

import { z } from "zod";
import { supabaseServer } from "@/lib/supabase/server";

export interface PublicFormState {
  ok: boolean;
  error?: string;
}

/** reCAPTCHA v3 server check. Skipped (returns true) when no secret is
 *  configured; with a secret set, a missing/invalid token or low score fails. */
async function verifyRecaptcha(token: FormDataEntryValue | null): Promise<boolean> {
  const secret = process.env.RECAPTCHA_SECRET_KEY;
  if (!secret) return true;
  if (typeof token !== "string" || !token) return false;
  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
    });
    const data = (await res.json()) as { success: boolean; score?: number };
    return data.success && (data.score ?? 0) >= 0.5;
  } catch {
    return false;
  }
}

const inquirySchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.string().trim().email("Valid email required"),
  company: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  message: z.string().trim().min(10, "Tell us a bit more (10+ characters)").max(5000),
  agree: z.literal("on", {
    errorMap: () => ({ message: "Please agree to the Terms of Service and Privacy Policy" }),
  }),
  website: z.string().max(0).optional(), // honeypot — bots fill it
});

export async function submitInquiry(
  _prev: PublicFormState,
  formData: FormData,
): Promise<PublicFormState> {
  const parsed = inquirySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  if (!(await verifyRecaptcha(formData.get("recaptcha_token")))) {
    return { ok: false, error: "Spam check failed — please try again." };
  }
  const { website: _hp, agree: _agree, ...row } = parsed.data;

  const db = await supabaseServer();
  const { error } = await db.from("contact_inquiries").insert({
    name: row.name,
    email: row.email,
    company: row.company || null,
    phone: row.phone || null,
    message: row.message,
  });
  if (error) return { ok: false, error: "Could not send your message. Please try again." };
  return { ok: true };
}

const applicationSchema = z.object({
  job_post_id: z.string().uuid(),
  name: z.string().trim().min(1, "Name is required").max(200),
  email: z.string().trim().email("Valid email required"),
  phone: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, "Enter a valid phone number"),
  country: z.string().trim().min(1, "Country is required").max(100),
  linkedin: z.string().trim().url("LinkedIn must be a valid URL").max(500),
  salary_range: z.string().trim().min(1, "Salary range is required").max(100),
  resume_url: z.string().trim().url("Please upload your resume").max(1000),
  portfolio: z.string().trim().url("Portfolio must be a valid URL").max(500).or(z.literal("")).optional(),
  cover_letter: z.string().trim().max(5000).optional(),
  website: z.string().max(0).optional(), // honeypot
});

const RESUME_TYPES: Record<string, string> = {
  "application/pdf": "pdf",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

/** Public resume upload (pre-upload pattern): the applicant's browser uploads
 *  the file first and the form submits only the resulting URL, keeping the
 *  application request small. Validates type and size. */
export async function uploadResume(
  formData: FormData,
): Promise<{ ok: boolean; error?: string; url?: string }> {
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "No file" };
  const ext = RESUME_TYPES[file.type];
  if (!ext) return { ok: false, error: "Resume must be a PDF or Word document" };
  if (file.size > 1024 * 1024) return { ok: false, error: "Resume must be under 1 MB" };

  const { supabaseAdmin } = await import("@/lib/supabase/admin");
  const admin = supabaseAdmin();
  const path = `resumes/${crypto.randomUUID()}.${ext}`;
  const { error } = await admin.storage.from("media").upload(path, file, { contentType: file.type });
  if (error) return { ok: false, error: `Upload failed: ${error.message}` };
  return { ok: true, url: admin.storage.from("media").getPublicUrl(path).data.publicUrl };
}

export async function submitApplication(
  _prev: PublicFormState,
  formData: FormData,
): Promise<PublicFormState> {
  const parsed = applicationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  if (!(await verifyRecaptcha(formData.get("recaptcha_token")))) {
    return { ok: false, error: "Spam check failed — please try again." };
  }
  const { website: _hp, ...row } = parsed.data;

  const db = await supabaseServer();

  // The job must exist and be open.
  const { data: job } = await db
    .from("job_posts")
    .select("id, title, is_open")
    .eq("id", row.job_post_id)
    .single();
  if (!job?.is_open) return { ok: false, error: "This position is no longer open." };

  const { error } = await db.from("candidates").insert({
    job_post_id: row.job_post_id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    country: row.country,
    linkedin: row.linkedin,
    salary_range: row.salary_range,
    resume_url: row.resume_url,
    portfolio: row.portfolio || null,
    cover_letter: row.cover_letter || null,
  });
  if (error) return { ok: false, error: "Could not submit your application. Please try again." };
  return { ok: true };
}
