import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import { Section } from "@/components/public/sections";
import { PrevNextNav, type NavLink } from "@/components/public/prev-next-nav";
import { formatDateHuman } from "@/lib/dates";
import { initials } from "@/lib/utils";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const db = await supabaseServer();
  const { data } = await db
    .from("blog_posts")
    .select("title, excerpt, cover_url")
    .eq("slug", slug)
    .eq("approval_status", "approved")
    .maybeSingle();
  if (!data) return { title: "Blog" };
  return {
    title: data.title,
    description: data.excerpt,
    openGraph: data.cover_url ? { images: [data.cover_url] } : undefined,
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = await supabaseServer();
  const { data: post } = await db
    .from("blog_posts")
    .select("*")
    .eq("slug", slug)
    .eq("approval_status", "approved")
    .maybeSingle();
  if (!post) notFound();

  // Anon-safe author card (name, avatar, role) via security-definer RPC.
  const { data: authorRows } = post.author_id
    ? await db.rpc("public_post_author", { p_author: post.author_id })
    : { data: null };
  const author = (authorRows as
    | { full_name: string; avatar_url: string | null; role_name: string; role_display: string }[]
    | null)?.[0];
  // Role label comes from the COO-editable display name; hidden for normal
  // staff. Strip any internal " - …" qualifier (e.g. "COO - Super Admin" → "COO").
  const roleLabel =
    author && author.role_name !== "staff" ? author.role_display.split(" - ")[0].trim() : null;

  // Adjacent posts (newest-first ordering) for prev/next navigation.
  const { data: navList } = await db
    .from("blog_posts")
    .select("id, slug, title")
    .eq("approval_status", "approved")
    .order("published_at", { ascending: false });
  const list = navList ?? [];
  const idx = list.findIndex((x) => x.id === post.id);
  const toLink = (p: (typeof list)[number] | undefined): NavLink =>
    p ? { href: `/blog/${p.slug}`, title: p.title } : null;
  const olderPost = idx >= 0 ? toLink(list[idx + 1]) : null;
  const newerPost = idx > 0 ? toLink(list[idx - 1]) : null;


  return (
    <article>
      <Section>
        <div className="mx-auto max-w-4xl">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink"
          >
            <ArrowLeft size={14} /> All posts
          </Link>

          <h1 className="mt-5 font-display text-3xl font-medium tracking-tight md:text-5xl">
            {post.title}
          </h1>
          <time className="mt-4 block font-mono text-[0.7rem] uppercase tracking-[0.15em] text-accent">
            {formatDateHuman(post.published_at?.slice(0, 10))}
          </time>

          {post.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={post.cover_url}
              alt={post.title}
              loading="lazy"
              decoding="async"
              className="mt-8 w-full border border-accent/15 object-cover"
            />
          )}

          <div className="mt-8 whitespace-pre-wrap font-light leading-relaxed text-ink/80">
            {post.body}
          </div>

          <div className="mt-10 flex items-center gap-4 border-t border-accent/15 pt-8">
            {author?.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={author.avatar_url}
                alt={post.author_name}
                loading="lazy"
                decoding="async"
                className="h-12 w-12 shrink-0 border border-accent/30 object-cover"
              />
            ) : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center border border-accent/30 font-mono text-sm text-accent">
                {initials(post.author_name)}
              </span>
            )}
            <div>
              <div className="font-mono text-[0.65rem] uppercase tracking-[0.15em] text-muted">Written by</div>
              <div className="mt-0.5 font-display text-base font-medium">
                {post.author_name}
                {roleLabel && <span className="font-light text-muted"> ({roleLabel})</span>}
              </div>
            </div>
          </div>

          <PrevNextNav prev={olderPost} next={newerPost} />
        </div>
      </Section>
    </article>
  );
}
