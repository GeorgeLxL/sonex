import type { Metadata } from "next";
import { supabaseServer } from "@/lib/supabase/server";
import { getContent, text, list } from "@/lib/content";
import { Section, SectionTitle, CtaBand } from "@/components/public/sections";
import { IconByName } from "@/components/icon-map";
import { PageHero } from "@/components/public/page-hero";
import { TeamList, type TeamCard } from "@/components/public/team-list";

export const metadata: Metadata = {
  title: "About",
  description: "Who we are: the mission, values and leadership team behind Sonex-Digital.",
};

interface ValueItem { title: string; body: string }
interface StatItem { label: string; value: string }

export default async function AboutPage() {
  const db = await supabaseServer();
  const [content, teamCards] = await Promise.all([
    getContent(["about.story", "about.mission", "about.values", "about.stats", "about.team"]),
    // Members with "Show card" ticked in /admin/staff.
    db.rpc("public_team_cards"),
  ]);

  const values = list<ValueItem>(content, "about.values", "values");
  const stats = list<StatItem>(content, "about.stats", "stats");
  const ROLE_LABEL: Record<string, string> = {
    ceo: "Chief Executive Officer",
    cto: "Chief Technology Officer",
    coo: "Chief Operating Officer",
    cpo: "Chief Product Officer",
  };
  const team: TeamCard[] = (
    (teamCards.data ?? []) as {
      role_name: string;
      role_display: string;
      full_name: string;
      avatar_url: string | null;
      bio: string;
    }[]
  ).map((m) => ({
    name: m.full_name,
    role: ROLE_LABEL[m.role_name] ?? m.role_display,
    avatarUrl: m.avatar_url,
    bio: m.bio,
  }));

  return (
    <>
      <PageHero title="About us" sub={text(content, "about.story", "body")} bg='about' />

      <Section tint>
        <div className="grid gap-px border border-accent/15 bg-accent/15 md:grid-cols-2">
          <div className="bg-bg p-8">
            <h2 className="font-mono text-[0.68rem] uppercase tracking-[0.25em] text-accent">Mission</h2>
            <p className="mt-4 font-display text-xl font-medium leading-relaxed">{text(content, "about.mission", "mission")}</p>
          </div>
          <div className="bg-bg p-8">
            <h2 className="font-mono text-[0.68rem] uppercase tracking-[0.25em] text-accent">Vision</h2>
            <p className="mt-4 font-display text-xl font-medium leading-relaxed">{text(content, "about.mission", "vision")}</p>
          </div>
        </div>
      </Section>

      {team.length > 0 && (
        <Section>
          <SectionTitle
            kicker={text(content, "about.team", "kicker", "Our team")}
            title={text(content, "about.team", "title", "The people behind the product")}
            sub={text(content, "about.team", "body", "Meet the people who design, build and run your software.")}
          />
          <TeamList members={team} />
        </Section>
      )}

      <Section>
        <SectionTitle kicker="Values" title="What we stand for" />
        <div className="grid gap-px border border-accent/15 bg-accent/15 sm:grid-cols-2 lg:grid-cols-4">
          {values.map((v, i) => (
            <div key={i} className="bg-bg p-6 transition-colors hover:bg-surface-2">
              <span className="inline-flex h-11 w-11 items-center justify-center border border-accent/30 text-accent">
                <IconByName name={["sparkles", "shield", "workflow", "zap"][i % 4]} size={18} />
              </span>
              <h3 className="mt-5 font-display text-lg font-medium">{v.title}</h3>
              <p className="mt-2 text-sm font-light leading-relaxed text-muted">{v.body}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section>
        <SectionTitle kicker="Numbers" title="Company stats" />
        <div className="grid gap-px border border-accent/15 bg-accent/15 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map((s, i) => (
            <div key={i} className="bg-bg p-8 text-center">
              <div className="font-display text-4xl font-medium tracking-tight text-accent">
                {s.value}
              </div>
              <div className="mt-2 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-muted">{s.label}</div>
            </div>
          ))}
        </div>
      </Section>

      <CtaBand title="Work with us" body="As a client or as a teammate — we would love to hear from you." button="Get in touch" />
    </>
  );
}
