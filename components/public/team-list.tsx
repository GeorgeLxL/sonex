import { initials } from "@/lib/utils";

export interface TeamCard {
  name: string;
  role: string;
  avatarUrl: string | null;
  bio: string;
}

/** Vertical team list: one full-width card per member, small photo on the
 *  left and the details filling the rest of the row. */
export function TeamList({ members }: { members: TeamCard[] }) {
  const photo = "h-56 w-44 shrink-0 border border-accent/30";
  return (
    <ul className="grid gap-px border border-accent/15 bg-accent/15">
      {members.map((m, i) => (
        <li
          key={i}
          className="flex flex-col gap-6 bg-bg p-7 transition-colors hover:bg-surface-2 sm:flex-row sm:gap-8 sm:p-8"
        >
          {m.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={m.avatarUrl}
              alt={m.name}
              loading="lazy"
              decoding="async"
              className={`${photo} object-cover object-top`}
            />
          ) : (
            <div className={`${photo} flex items-center justify-center font-mono text-2xl text-accent`}>
              {initials(m.name)}
            </div>
          )}
          <div className="min-w-0 flex-1 sm:pt-1">
            <h3 className="font-display text-2xl font-medium">{m.name}</h3>
            <div className="mt-2 font-mono text-[0.65rem] uppercase tracking-[0.15em] text-accent">{m.role}</div>
            {m.bio && (
              <p className="mt-4 whitespace-pre-wrap text-sm font-light leading-relaxed text-muted">{m.bio}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
