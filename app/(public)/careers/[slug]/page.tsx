import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MapPin, Briefcase } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import { Section } from "@/components/public/sections";
import { ApplicationForm } from "@/components/public/forms";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const db = await supabaseServer();
  const { data } = await db
    .from("job_posts")
    .select("title")
    .eq("slug", slug)
    .eq("is_open", true)
    .maybeSingle();
  if (!data) return { title: "Careers" };
  return { title: data.title, description: `Apply for ${data.title} at Sonex-Digital.` };
}

export default async function JobPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await supabaseServer();
  const { data: job } = await db
    .from("job_posts")
    .select("*")
    .eq("slug", slug)
    .eq("is_open", true)
    .maybeSingle();
  if (!job) notFound();

  return (
    <Section>
      <div className="mx-auto max-w-3xl">
        <Link
          href="/careers"
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-accent"
        >
          <ArrowLeft size={14} /> All positions
        </Link>

        <h1 className="mt-5 font-display text-3xl font-medium tracking-tight md:text-4xl">{job.title}</h1>
        <div className="mt-3 flex flex-wrap gap-4 font-mono text-[0.7rem] uppercase tracking-[0.1em] text-accent">
          <span className="inline-flex items-center gap-1.5"><Briefcase size={13} /> {job.department} · {job.employment_type}</span>
          <span className="inline-flex items-center gap-1.5"><MapPin size={13} /> {job.location}</span>
          {job.salary_range && <span>{job.salary_range}</span>}
        </div>

        {job.description && (
          <div className="mt-10">
            <h2 className="mb-4 font-mono text-[0.68rem] uppercase tracking-[0.25em] text-accent">About the role</h2>
            {/* Admin-authored HTML from the recruitment CMS (trusted). */}
            <div className="rich-text" dangerouslySetInnerHTML={{ __html: job.description }} />
          </div>
        )}

        {job.requirements && (
          <div className="mt-10">
            <h2 className="mb-4 font-mono text-[0.68rem] uppercase tracking-[0.25em] text-accent">Requirements</h2>
            <div className="rich-text" dangerouslySetInnerHTML={{ __html: job.requirements }} />
          </div>
        )}

        <div className="mt-12 border-t border-accent/15 pt-10">
          <h2 className="font-display text-2xl font-medium tracking-tight">Apply for this role</h2>
          <p className="mt-2 text-sm font-light text-muted">Fields marked * are required.</p>
          <div className="mt-6">
            <ApplicationForm jobId={job.id} />
          </div>
        </div>
      </div>
    </Section>
  );
}
