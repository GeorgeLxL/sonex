import { ArrowUpRight } from "lucide-react";
import { supabaseServer } from "@/lib/supabase/server";
import { Section, SectionTitle } from "@/components/public/sections";

interface Product {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  url: string;
}

/** Products Sonex builds and operates itself (freemium/subscription).
 *  Full-width [image | title + description] cards; each opens its live
 *  link in a new tab. Renders nothing when there are no published products. */
export async function ProductsSection({ tint }: { tint?: boolean }) {
  const db = await supabaseServer();
  const { data } = await db
    .from("products")
    .select("id, title, description, image_url, url")
    .eq("is_published", true)
    .order("sort_order");
  const products = (data ?? []) as Product[];
  if (products.length === 0) return null;

  return (
    <Section tint={tint} id="products">
      <SectionTitle
        kicker="Our products"
        title="Products we build and run"
        sub="Beyond client work, we launch and operate our own software as full products."
      />
      <div className="grid gap-px border border-accent/15 bg-accent/15">
        {products.map((p) => {
          const inner = (
            <>
              {p.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={p.image_url}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="h-56 w-full object-cover md:h-full"
                />
              ) : (
                <div className="flex h-56 w-full items-center justify-center bg-surface-2 font-display text-4xl font-medium text-accent/30 md:h-full">
                  {p.title.slice(0, 2)}
                </div>
              )}
              <div className="flex flex-col justify-center p-8 md:p-10">
                <h3 className="flex items-center gap-2 font-display text-2xl font-medium tracking-tight transition-colors group-hover:text-accent">
                  {p.title}
                  {p.url && (
                    <ArrowUpRight size={18} className="text-accent/60 transition-colors group-hover:text-accent" />
                  )}
                </h3>
                <p className="mt-3 font-light leading-relaxed text-muted">{p.description}</p>
              </div>
            </>
          );
          const cardClass =
            "group grid overflow-hidden bg-bg transition-colors hover:bg-surface-2 md:grid-cols-2";
          return p.url ? (
            <a key={p.id} href={p.url} target="_blank" rel="noreferrer" className={cardClass}>
              {inner}
            </a>
          ) : (
            <div key={p.id} className={cardClass}>
              {inner}
            </div>
          );
        })}
      </div>
    </Section>
  );
}
