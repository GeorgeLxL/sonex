import Image from "next/image";
import { IconByName } from "@/components/icon-map";

/** Background artwork per service, from public/service/. */
const SERVICE_IMAGES: Record<string, string> = {
  "web-development": "/service/service-web.jpg",
  "mobile-apps": "/service/service-mobile.jpg",
  "erp-development": "/service/service-erp.jpg",
  "saas-development": "/service/service-saas.jpg",
  "ai-automation": "/service/service-ai.jpg",
  "cloud-devops": "/service/service-devops.jpg",
  "agentic-development": "/service/service-agentic.svg",
};

export interface ServiceCardData {
  slug: string;
  title: string;
  summary: string;
  icon: string;
}

/** Core-strength services shown as full-width banners at the top of the grid. */
const SPOTLIGHT_SLUGS = ["agentic-development"];
/** Flagship services shown as large 2×2 cards on top of service grids. */
const FEATURED_SLUGS = ["erp-development"];

/** Split services into spotlight, featured (in slug-list order) and the rest. */
export function splitFeatured<T extends { slug: string }>(
  all: T[],
): { spotlight: T[]; featured: T[]; rest: T[] } {
  const pick = (slugs: string[]) =>
    slugs.map((slug) => all.find((s) => s.slug === slug)).filter((s): s is T => s != null);
  const special = [...SPOTLIGHT_SLUGS, ...FEATURED_SLUGS];
  return {
    spotlight: pick(SPOTLIGHT_SLUGS),
    featured: pick(FEATURED_SLUGS),
    rest: all.filter((s) => !special.includes(s.slug)),
  };
}

/** Bento grid of service cards: spotlight banners (full width), then the
 *  featured 2×2 card with compact cards filling the remaining cells.
 *  `linkToSections` links each card to its detail block (#slug) on /services. */
export function ServiceBento({
  services,
  linkToSections,
}: {
  services: (ServiceCardData & { id: string })[];
  linkToSections?: boolean;
}) {
  const { spotlight, featured, rest } = splitFeatured(services);
  const href = (s: ServiceCardData) => (linkToSections ? `#${s.slug}` : undefined);
  return (
    <div className="grid gap-px border border-accent/15 bg-accent/15 md:grid-cols-3">
      {spotlight.map((s, i) => (
        <ServiceCard key={s.id} service={s} index={i} variant="wide" href={href(s)} className="md:col-span-3" />
      ))}
      {featured.map((s, i) => (
        <ServiceCard
          key={s.id}
          service={s}
          index={spotlight.length + i}
          variant="featured"
          href={href(s)}
          className="md:col-span-2 md:row-span-2"
        />
      ))}
      {rest.map((s, i) => (
        <ServiceCard
          key={s.id}
          service={s}
          index={spotlight.length + featured.length + i}
          variant="compact"
          href={href(s)}
        />
      ))}
    </div>
  );
}

/** Luxury service card: artwork behind a dark scrim, hairline icon box,
 *  serif title. Renders as an anchor when `href` is given.
 *  `variant`: "wide" = full-width spotlight banner; "featured" = the large
 *  bento cell with badge; "compact" = 1×1 bento cell; default = classic card
 *  (detail grids). */
export function ServiceCard({
  service: s,
  index,
  href,
  variant,
  className,
}: {
  service: ServiceCardData;
  index: number;
  href?: string;
  variant?: "wide" | "featured" | "compact";
  /** Extra classes on the root wrapper — e.g. grid spans in bento layouts. */
  className?: string;
}) {
  const img = SERVICE_IMAGES[s.slug];
  const featured = variant === "featured";
  const compact = variant === "compact";
  const wide = variant === "wide";

  const inner = (
    <>
      {img && (
        <Image
          src={img}
          alt=""
          fill
          unoptimized={img.endsWith(".svg")}
          sizes={wide ? "100vw" : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      )}
      <div
        className={`absolute inset-0 bg-gradient-to-t from-black/90 via-black/60 to-black/30 ${
          wide ? "md:bg-gradient-to-r md:from-black/90 md:via-black/70 md:to-black/20" : ""
        }`}
      />
      {(featured || wide) && (
        <span className="absolute right-4 top-4 bg-accent px-2.5 py-1 font-mono text-[0.6rem] uppercase tracking-[0.15em] text-accent-ink">
          {wide ? "Core strength" : "Featured"}
        </span>
      )}
      {/* Bento grid: 1×1 cells are 16:9; the featured card spans 2×2 from md
          up and stretches to the rows, which keeps roughly the same ratio.
          The wide spotlight banner spans all 3 columns at a fixed min height. */}
      <div
        className={`relative flex h-full flex-col p-5 ${
          wide
            ? "aspect-video md:aspect-auto md:min-h-[280px] md:p-8"
            : featured
            ? "aspect-video md:aspect-auto md:p-7"
            : compact
              ? "aspect-video"
              : "min-h-[200px]"
        }`}
      >
        <span className="inline-flex h-11 w-11 items-center justify-center border border-accent/40 bg-black/30 text-accent">
          <IconByName name={s.icon} size={featured || wide ? 20 : 18} />
        </span>
        <h3
          className={`mt-auto pt-6 font-display font-medium text-white ${
            wide ? "text-xl md:text-3xl" : featured ? "text-xl md:text-2xl" : compact ? "text-xl" : "text-lg"
          }`}
        >
          {s.title}
        </h3>
        <p className={`mt-2 text-sm font-light leading-relaxed text-white/70 ${wide ? "max-w-xl md:text-base" : ""}`}>
          {s.summary}
        </p>
      </div>
    </>
  );

  const cardClass = "group relative block h-full overflow-hidden transition-colors";

  return (
    <div className={`relative ${className ?? ""}`}>
      {href ? (
        <a href={href} className={cardClass}>
          {inner}
        </a>
      ) : (
        <div className={cardClass}>{inner}</div>
      )}
    </div>
  );
}
