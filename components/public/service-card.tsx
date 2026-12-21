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
};

export interface ServiceCardData {
  slug: string;
  title: string;
  summary: string;
  icon: string;
}

/** Services kept out of the card grids. Agentic development is woven into
 *  every card instead, and has its own sections on /services. */
const GRID_HIDDEN_SLUGS = ["agentic-development"];
/** Flagship services shown as large 2×2 cards on top of service grids. */
const FEATURED_SLUGS = ["erp-development"];

/** Split services into featured (in FEATURED_SLUGS order) and the rest. */
export function splitFeatured<T extends { slug: string }>(all: T[]): { featured: T[]; rest: T[] } {
  const featured = FEATURED_SLUGS.map((slug) => all.find((s) => s.slug === slug)).filter(
    (s): s is T => s != null,
  );
  const rest = all.filter((s) => !FEATURED_SLUGS.includes(s.slug));
  return { featured, rest };
}

/** Bento grid of service cards: the featured 2×2 card with compact cards
 *  filling the remaining cells (6 services = 3 full rows).
 *  `linkToSections` links each card to its detail block (#slug) on /services. */
export function ServiceBento({
  services,
  linkToSections,
}: {
  services: (ServiceCardData & { id: string })[];
  linkToSections?: boolean;
}) {
  const { featured, rest } = splitFeatured(services.filter((s) => !GRID_HIDDEN_SLUGS.includes(s.slug)));
  const href = (s: ServiceCardData) => (linkToSections ? `#${s.slug}` : undefined);
  return (
    <div className="grid gap-px border border-accent/15 bg-accent/15 md:grid-cols-3">
      {featured.map((s, i) => (
        <ServiceCard
          key={s.id}
          service={s}
          index={i}
          variant="featured"
          href={href(s)}
          className="md:col-span-2 md:row-span-2"
        />
      ))}
      {rest.map((s, i) => (
        <ServiceCard key={s.id} service={s} index={featured.length + i} variant="compact" href={href(s)} />
      ))}
    </div>
  );
}

/** Luxury service card: artwork behind a dark scrim, hairline icon box,
 *  serif title and summary. Renders as an anchor when `href` is given.
 *  `variant`: "featured" = the large bento cell with badge; "compact" = 1×1
 *  bento cell; default = classic card (detail grids). */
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
  variant?: "featured" | "compact";
  /** Extra classes on the root wrapper — e.g. grid spans in bento layouts. */
  className?: string;
}) {
  const img = SERVICE_IMAGES[s.slug];
  const featured = variant === "featured";
  const compact = variant === "compact";

  const inner = (
    <>
      {img && (
        <Image
          src={img}
          alt=""
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/70 to-black/30" />
      {featured && (
        <span className="absolute right-4 top-4 bg-accent px-2.5 py-1 font-mono text-[0.6rem] uppercase tracking-[0.15em] text-accent-ink">
          Featured
        </span>
      )}
      {/* Cells grow with their text (no fixed 16:9) so the longer summaries
          always fit; grid rows keep neighbours equal, the featured card spans 2×2. */}
      <div
        className={`relative flex h-full flex-col p-5 ${
          featured ? "min-h-[320px] md:p-7" : compact ? "min-h-[250px]" : "min-h-[200px]"
        }`}
      >
        <span className="inline-flex h-11 w-11 items-center justify-center border border-accent/40 bg-black/30 text-accent">
          <IconByName name={s.icon} size={featured ? 20 : 18} />
        </span>
        <h3
          className={`mt-auto pt-6 font-display font-medium text-white ${
            featured ? "text-xl md:text-2xl" : compact ? "text-xl" : "text-lg"
          }`}
        >
          {s.title}
        </h3>
        <p className={`mt-2 text-sm font-light leading-relaxed text-white/75 ${featured ? "max-w-xl md:text-base" : ""}`}>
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
