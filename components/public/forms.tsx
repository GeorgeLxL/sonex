"use client";

import { useActionState, useState } from "react";
import { ArrowRight } from "lucide-react";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";
import { submitInquiry, submitApplication, uploadResume, type PublicFormState } from "@/server/actions/public";
import { Input, Textarea, FileInput } from "@/components/ui";
import { getRecaptchaToken } from "@/lib/recaptcha";

const initial: PublicFormState = { ok: false };

/** Mono uppercase accent label, matching the design's form labels. */
const lbl = "mb-2 block font-mono text-[0.62rem] uppercase tracking-[0.2em] text-accent";
/** Solid accent submit button. */
const submitBtn =
  "inline-flex items-center justify-center gap-2 bg-accent px-8 py-3.5 text-sm font-medium uppercase tracking-[0.06em] text-accent-ink transition-colors hover:bg-accent/85 disabled:cursor-not-allowed disabled:opacity-50";

function FormSuccess({ title, body }: { title: string; body: string }) {
  return (
    <div className="border border-accent/30 bg-accent/[.04] p-8">
      <p className="font-display text-xl font-medium">{title}</p>
      <p className="mt-2 text-sm font-light leading-relaxed text-muted">{body}</p>
    </div>
  );
}

export function ContactForm() {
  const [state, action, pending] = useActionState(
    async (prev: PublicFormState, formData: FormData) => {
      const token = await getRecaptchaToken("contact");
      if (token) formData.set("recaptcha_token", token);
      return submitInquiry(prev, formData);
    },
    initial,
  );

  if (state.ok) {
    return (
      <FormSuccess
        title="Thank you."
        body="We've received your message and will be in touch within one business day."
      />
    );
  }

  return (
    <form action={action} className="space-y-6">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className={lbl}>Name *</label>
          <Input id="contact-name" name="name" required maxLength={200} placeholder="Your name" />
        </div>
        <div>
          <label htmlFor="contact-email" className={lbl}>Email *</label>
          <Input id="contact-email" name="email" type="email" required placeholder="your@email.com" />
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-company" className={lbl}>Company</label>
          <Input id="contact-company" name="company" maxLength={200} placeholder="Your company name" />
        </div>
        <div>
          <label htmlFor="contact-phone" className={lbl}>Phone number</label>
          <Input id="contact-phone" name="phone" type="tel" maxLength={50} placeholder="+1 (555) 000-0000" />
        </div>
      </div>
      <div>
        <label htmlFor="contact-message" className={lbl}>Tell us about your project *</label>
        <Textarea id="contact-message" name="message" required rows={5} maxLength={5000} placeholder="What are you building? What's the timeline and goals?" />
      </div>
      {/* Honeypot */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex items-start gap-2.5 text-sm font-light text-muted">
        <input type="checkbox" name="agree" required className="mt-0.5" />
        <span>
          By clicking the &ldquo;Send message&rdquo; button, you agree to our{" "}
          <a href="/terms" target="_blank" rel="noreferrer" className="text-accent hover:underline">
            Terms of Service
          </a>{" "}
          and{" "}
          <a href="/privacy" target="_blank" rel="noreferrer" className="text-accent hover:underline">
            Privacy Policy
          </a>
          .
        </span>
      </label>
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={submitBtn}>
        {pending ? "Sending…" : "Send message"} <ArrowRight size={14} />
      </button>
    </form>
  );
}

/** Resume picker that uploads on selection and stores the URL in a hidden
 *  input, so the application submit stays small (under the body limit). */
function ResumeField() {
  const [url, setUrl] = useState("");
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-2">
      <input type="hidden" name="resume_url" value={url} />
      <FileInput
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        label="Upload resume"
        disabled={busy}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setBusy(true);
          setError(null);
          setUrl("");
          setName(file.name);
          const fd = new FormData();
          fd.append("file", file);
          try {
            const res = await uploadResume(fd);
            if (!res.ok || !res.url) {
              setError(res.error ?? "Upload failed");
              setName(null);
            } else {
              setUrl(res.url);
            }
          } catch {
            setError("Upload failed — the file may be too large (max 1 MB).");
            setName(null);
          } finally {
            setBusy(false);
          }
        }}
      />
      {busy && <p className="text-xs text-muted">Uploading…</p>}
      {url && name && <p className="text-xs text-accent">Uploaded: {name}</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

/** International phone field; stores the E.164 value in a hidden input. */
function PhoneField() {
  const [value, setValue] = useState<string | undefined>(undefined);
  const invalid = !!value && !isValidPhoneNumber(value);
  return (
    <div>
      <input type="hidden" name="phone" value={value ?? ""} />
      <PhoneInput international defaultCountry="US" value={value} onChange={setValue} />
      {invalid && <p className="mt-1.5 text-xs text-danger">Enter a valid phone number.</p>}
    </div>
  );
}

export function ApplicationForm({ jobId }: { jobId: string }) {
  const [state, action, pending] = useActionState(
    async (prev: PublicFormState, formData: FormData) => {
      const token = await getRecaptchaToken("apply");
      if (token) formData.set("recaptcha_token", token);
      return submitApplication(prev, formData);
    },
    initial,
  );

  if (state.ok) {
    return (
      <FormSuccess
        title="Application received."
        body="Thanks for applying — we review every application and reply within a week."
      />
    );
  }

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="job_post_id" value={jobId} />
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="ap-name" className={lbl}>Name *</label>
          <Input id="ap-name" name="name" required maxLength={200} />
        </div>
        <div>
          <label htmlFor="ap-email" className={lbl}>Email *</label>
          <Input id="ap-email" name="email" type="email" required />
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className={lbl}>Phone *</label>
          <PhoneField />
        </div>
        <div>
          <label htmlFor="ap-country" className={lbl}>Country *</label>
          <Input id="ap-country" name="country" required maxLength={100} />
        </div>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label htmlFor="ap-linkedin" className={lbl}>LinkedIn *</label>
          <Input id="ap-linkedin" name="linkedin" type="url" required placeholder="https://linkedin.com/in/…" />
        </div>
        <div>
          <label htmlFor="ap-salary" className={lbl}>Salary range *</label>
          <Input id="ap-salary" name="salary_range" required maxLength={100} placeholder="e.g. $120k–$150k" />
        </div>
      </div>
      <div>
        <label className={lbl}>Resume * (PDF or Word, max 1 MB)</label>
        <ResumeField />
      </div>
      <div>
        <label htmlFor="ap-portfolio" className={lbl}>Portfolio</label>
        <Input id="ap-portfolio" name="portfolio" type="url" placeholder="https://…" />
      </div>
      <div>
        <label htmlFor="ap-cover" className={lbl}>Cover letter</label>
        <Textarea id="ap-cover" name="cover_letter" rows={5} maxLength={5000} placeholder="Why this role, why you." />
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state.error && <p className="text-sm text-danger">{state.error}</p>}
      <button type="submit" disabled={pending} className={submitBtn}>
        {pending ? "Submitting…" : "Submit application"} <ArrowRight size={14} />
      </button>
    </form>
  );
}
