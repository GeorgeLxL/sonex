import { CheckCircle2 } from "lucide-react";
import { Section, SectionTitle } from "@/components/public/sections";
import { IconByName } from "@/components/icon-map";
import { TechChips } from "@/components/public/tech-chip";

/** What we build with agents — one card each. */
const AGENT_TYPES = [
  {
    icon: "workflow",
    title: "Workflow agents",
    body: "Agents that take over multi-step back-office work: triaging requests, processing documents and updating records across your ERP, CRM and internal tools.",
  },
  {
    icon: "bot",
    title: "Customer-facing agents",
    body: "Support and sales agents grounded in your own knowledge base. They resolve requests end to end and hand over to your team cleanly when a person is needed.",
  },
  {
    icon: "network",
    title: "Multi-agent systems",
    body: "Specialised agents that research, plan, act and check each other's work, coordinated by an orchestrator for processes too complex for a single prompt.",
  },
  {
    icon: "code",
    title: "Agentic engineering",
    body: "We build our own software with AI coding agents under senior engineering review. You get to production faster, with the same tests and code standards.",
  },
];

/** How we make agents safe to run in production. */
const GUARDRAILS = [
  "Scoped tool access through audited APIs and MCP servers, never open-ended permissions",
  "Human approval built in for payments, deletions and other high-stakes actions",
  "Evaluation suites run on real cases before every release",
  "Tracing, cost and quality monitoring once the agent is live",
  "Model-agnostic: Claude, GPT and open-source models, chosen per task",
];

const AGENT_STACK = ["Anthropic", "OpenAI", "MCP", "LangGraph", "Python", "TypeScript", "PostgreSQL"];

/** Services page block presenting agentic development as a core strength.
 *  Static copy (not CMS-managed) so it always shows. */
export function AgenticShowcase() {
  return (
    <Section tint id="agentic">
      <SectionTitle
        kicker="Core strength"
        title="Agentic development"
        sub="We design, build and run AI agents that plan multi-step tasks, use your tools and APIs, and know when to hand over to a person, with the guardrails, evaluation and monitoring a production system needs."
      />

      <div className="grid gap-px border border-accent/15 bg-accent/15 sm:grid-cols-2 lg:grid-cols-4">
        {AGENT_TYPES.map((a) => (
          <div key={a.title} className="bg-bg p-6 transition-colors hover:bg-surface-2">
            <span className="inline-flex h-11 w-11 items-center justify-center border border-accent/30 text-accent">
              <IconByName name={a.icon} size={18} strokeWidth={1.5} />
            </span>
            <h3 className="mt-5 font-display text-lg font-medium">{a.title}</h3>
            <p className="mt-2 text-sm font-light leading-relaxed text-muted">{a.body}</p>
          </div>
        ))}
      </div>

      <div className="mt-14 grid gap-10 lg:grid-cols-2">
        <div>
          <h3 className="font-mono text-[0.68rem] uppercase tracking-[0.25em] text-accent">
            Built to be trusted
          </h3>
          <ul className="mt-5 space-y-3">
            {GUARDRAILS.map((g) => (
              <li key={g} className="flex gap-3 text-sm font-light leading-relaxed text-muted">
                <CheckCircle2 size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-accent" />
                {g}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3 className="font-mono text-[0.68rem] uppercase tracking-[0.25em] text-accent">
            Agent stack
          </h3>
          <div className="mt-5">
            <TechChips items={AGENT_STACK} />
          </div>
        </div>
      </div>
    </Section>
  );
}
