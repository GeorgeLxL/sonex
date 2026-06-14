import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

export type NavLink = { href: string; title: string } | null;

/** Previous/next navigation between detail pages (blog posts, case studies).
 *  Hairline two-up; an empty side keeps the layout balanced. */
export function PrevNextNav({
  prev,
  next,
  prevLabel = "Previous",
  nextLabel = "Next",
}: {
  prev: NavLink;
  next: NavLink;
  prevLabel?: string;
  nextLabel?: string;
}) {
  if (!prev && !next) return null;
  return (
    <div className="mt-14 grid gap-px border border-accent/15 bg-accent/15 sm:grid-cols-2">
      {prev ? (
        <Link href={prev.href} className="group flex flex-col gap-2 bg-bg p-6 transition-colors hover:bg-surface-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-accent">
            <ArrowLeft size={12} /> {prevLabel}
          </span>
          <span className="line-clamp-1 font-display text-base font-medium transition-colors group-hover:text-accent">
            {prev.title}
          </span>
        </Link>
      ) : (
        <div className="hidden bg-bg sm:block" />
      )}
      {next ? (
        <Link href={next.href} className="group flex flex-col items-end gap-2 bg-bg p-6 text-right transition-colors hover:bg-surface-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-[0.62rem] uppercase tracking-[0.2em] text-accent">
            {nextLabel} <ArrowRight size={12} />
          </span>
          <span className="line-clamp-1 font-display text-base font-medium transition-colors group-hover:text-accent">
            {next.title}
          </span>
        </Link>
      ) : (
        <div className="hidden bg-bg sm:block" />
      )}
    </div>
  );
}
