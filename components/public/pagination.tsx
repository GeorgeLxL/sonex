import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Luxury pagination: square hairline buttons, mono numbers, accent active.
 *  `makeHref` builds the URL for a given page (so callers can preserve other
 *  query params like the work filter). Renders nothing for a single page. */
export function Pagination({
  page,
  totalPages,
  makeHref,
}: {
  page: number;
  totalPages: number;
  makeHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;

  // First, last, and the current page ±1; gaps become a single ellipsis.
  const items: (number | "ellipsis")[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= 1) {
      items.push(i);
    } else if (items[items.length - 1] !== "ellipsis") {
      items.push("ellipsis");
    }
  }

  const base =
    "flex h-10 min-w-[2.5rem] items-center justify-center border px-2 font-mono text-xs tracking-[0.1em] transition-colors";
  const inactive = "border-accent/25 text-muted hover:border-accent/60 hover:text-accent";
  const active = "border-accent bg-accent text-accent-ink";
  const disabled = "cursor-not-allowed border-accent/10 text-muted/40";

  return (
    <nav aria-label="Pagination" className="mt-14 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={makeHref(page - 1)} aria-label="Previous page" className={`${base} ${inactive}`}>
          <ChevronLeft size={15} />
        </Link>
      ) : (
        <span aria-hidden className={`${base} ${disabled}`}>
          <ChevronLeft size={15} />
        </span>
      )}

      {items.map((it, i) =>
        it === "ellipsis" ? (
          <span key={`e${i}`} className="px-1 font-mono text-xs text-muted/50">
            …
          </span>
        ) : (
          <Link
            key={it}
            href={makeHref(it)}
            aria-current={it === page ? "page" : undefined}
            className={`${base} ${it === page ? active : inactive}`}
          >
            {String(it).padStart(2, "0")}
          </Link>
        ),
      )}

      {page < totalPages ? (
        <Link href={makeHref(page + 1)} aria-label="Next page" className={`${base} ${inactive}`}>
          <ChevronRight size={15} />
        </Link>
      ) : (
        <span aria-hidden className={`${base} ${disabled}`}>
          <ChevronRight size={15} />
        </span>
      )}
    </nav>
  );
}
