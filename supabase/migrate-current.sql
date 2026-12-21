-- =============================================================
-- MIGRATE CURRENT DB - run ONCE in the SQL editor, then delete.
-- Catch-up for a database created from an earlier setup.sql.
-- Idempotent: safe to run even if parts were already applied.
-- (Fresh installs use setup.sql instead and do NOT need this.)
-- =============================================================

-- ---------------- 1. per-user work schedules --------------------
alter table profiles add column if not exists work_start time not null default '09:00';
alter table profiles add column if not exists work_end   time not null default '18:00';

-- ---------------- 2. early-leave requests -----------------------
alter table leave_requests drop constraint if exists leave_requests_type_check;
alter table leave_requests add constraint leave_requests_type_check
  check (type in ('vacation', 'sick', 'personal', 'unpaid', 'early_leave'));
alter table leave_requests add column if not exists early_time time;

-- ---------------- 3. profile guard (staff may set own schedule) -
create or replace function guard_profile_update()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;     -- service role / seed
  if has_perm('staff', 'write') then return new; end if;
  if new.role_id is distinct from old.role_id
     or new.is_active is distinct from old.is_active
     or new.email is distinct from old.email
     or new.department_id is distinct from old.department_id
     or new.joined_at is distinct from old.joined_at then
    raise exception 'Not allowed to change role / status fields';
  end if;
  return new;
end $$;

-- ---------------- 4. deletable staff (author FKs -> set null) ---
alter table projects           drop constraint if exists projects_created_by_fkey;
alter table projects           add constraint projects_created_by_fkey           foreign key (created_by)   references profiles(id) on delete set null;
alter table project_members    drop constraint if exists project_members_added_by_fkey;
alter table project_members    add constraint project_members_added_by_fkey      foreign key (added_by)     references profiles(id) on delete set null;
alter table tasks              drop constraint if exists tasks_created_by_fkey;
alter table tasks              add constraint tasks_created_by_fkey              foreign key (created_by)   references profiles(id) on delete set null;
alter table task_attachments   drop constraint if exists task_attachments_uploaded_by_fkey;
alter table task_attachments   add constraint task_attachments_uploaded_by_fkey  foreign key (uploaded_by)  references profiles(id) on delete set null;
alter table leave_requests     drop constraint if exists leave_requests_reviewed_by_fkey;
alter table leave_requests     add constraint leave_requests_reviewed_by_fkey    foreign key (reviewed_by)  references profiles(id) on delete set null;
alter table announcements      drop constraint if exists announcements_created_by_fkey;
alter table announcements      add constraint announcements_created_by_fkey      foreign key (created_by)   references profiles(id) on delete set null;
alter table kb_articles        drop constraint if exists kb_articles_created_by_fkey;
alter table kb_articles        add constraint kb_articles_created_by_fkey        foreign key (created_by)   references profiles(id) on delete set null;
alter table kb_articles        drop constraint if exists kb_articles_updated_by_fkey;
alter table kb_articles        add constraint kb_articles_updated_by_fkey        foreign key (updated_by)   references profiles(id) on delete set null;
alter table expenses           drop constraint if exists expenses_created_by_fkey;
alter table expenses           add constraint expenses_created_by_fkey           foreign key (created_by)   references profiles(id) on delete set null;
alter table staff_salaries     drop constraint if exists staff_salaries_created_by_fkey;
alter table staff_salaries     add constraint staff_salaries_created_by_fkey     foreign key (created_by)   references profiles(id) on delete set null;
alter table salary_records     drop constraint if exists salary_records_confirmed_by_fkey;
alter table salary_records     add constraint salary_records_confirmed_by_fkey   foreign key (confirmed_by) references profiles(id) on delete set null;
alter table salary_adjustments drop constraint if exists salary_adjustments_added_by_fkey;
alter table salary_adjustments add constraint salary_adjustments_added_by_fkey   foreign key (added_by)     references profiles(id) on delete set null;

-- ---------------- 5. inquiry form: phone, no budget -------------
alter table contact_inquiries add column if not exists phone text;
alter table contact_inquiries drop column if exists budget;

-- ---------------- 6. notification fanout ------------------------
-- All active users holding a permission at the needed level,
-- mirroring has_perm(): COO always; user override wins; else role.
create or replace function users_with_perm(p_code text, p_need perm_level)
returns setof uuid language sql stable security definer set search_path = public as $$
  select p.id
    from profiles p
    join roles r on r.id = p.role_id
   where p.is_active
     and (
       r.name = 'coo'
       or coalesce(
            (select perm_rank(up.level) >= perm_rank(p_need)
               from user_permissions up
              where up.user_id = p.id and up.code = p_code),
            exists (select 1 from role_permissions rp
                     where rp.role_id = p.role_id and rp.code = p_code
                       and perm_rank(rp.level) >= perm_rank(p_need))
          )
     )
$$;
revoke all on function users_with_perm from public;
revoke all on function users_with_perm from anon;

-- Announcements -> a notification for every active staff member.
-- Gated: only announcement managers may call it.
create or replace function notify_all_staff(p_type text, p_title text, p_body text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not has_perm('announcements', 'write') then
    raise exception 'Not allowed';
  end if;
  insert into notifications (user_id, type, title, body, link)
  select id, p_type, p_title, coalesce(p_body, ''), p_link
    from profiles where is_active;
end $$;
revoke all on function notify_all_staff from public;
grant execute on function notify_all_staff to authenticated;
revoke execute on function notify_all_staff from anon;

-- Project reaches Done -> notify everyone in charge of payment
-- collection (= holders of projects.mark_paid write; per-user
-- revokes excluded). Trigger-based so it also fires when the task
-- rollup moves the status.
create or replace function notify_payment_ready_project()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'done' and old.status is distinct from new.status then
    insert into notifications (user_id, type, title, body, link)
    select u, 'payment_ready', 'Project Done - request payment',
           'Project "' || new.name || '" is Done. Time to ask the client for payment.',
           '/admin/projects/' || new.id
      from users_with_perm('projects.mark_paid', 'write') u;
  end if;
  return new;
end $$;
drop trigger if exists trg_project_payment_ready on projects;
create trigger trg_project_payment_ready after update on projects
  for each row execute function notify_payment_ready_project();

-- Milestone reaches Done -> same payment heads-up.
create or replace function notify_payment_ready_milestone()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_project_name text;
begin
  if new.status = 'done' and old.status is distinct from new.status then
    select name into v_project_name from projects where id = new.project_id;
    insert into notifications (user_id, type, title, body, link)
    select u, 'payment_ready', 'Milestone Done - request payment',
           'Milestone "' || new.title || '" of "' || coalesce(v_project_name, 'project') ||
           '" is Done. Time to ask the client for payment.',
           '/admin/projects/' || new.project_id
      from users_with_perm('projects.mark_paid', 'write') u;
  end if;
  return new;
end $$;
drop trigger if exists trg_milestone_payment_ready on project_milestones;
create trigger trg_milestone_payment_ready after update on project_milestones
  for each row execute function notify_payment_ready_milestone();

-- ---------------- 7. admins manage leave records directly -------
drop policy if exists leave_insert on leave_requests;
create policy leave_insert on leave_requests for insert to authenticated
  with check ((user_id = auth.uid() and status = 'pending')
              or has_perm('attendance', 'write'));

-- ---------------- 8. admin-managed leave reason catalog ----------
create table if not exists leave_types (
  id            uuid primary key default gen_random_uuid(),
  name          text unique not null,
  is_paid       boolean not null default true,
  requires_time boolean not null default false,
  sort_order    int not null default 0
);
alter table leave_types enable row level security;
drop policy if exists leave_types_read on leave_types;
create policy leave_types_read on leave_types for select to authenticated using (true);
drop policy if exists leave_types_write on leave_types;
create policy leave_types_write on leave_types for all to authenticated
  using (has_perm('attendance','write')) with check (has_perm('attendance','write'));
grant all on leave_types to anon, authenticated, service_role;

alter table leave_types add column if not exists single_day boolean not null default false;

insert into leave_types (name, is_paid, requires_time, single_day, sort_order) values
  ('Vacation',     true,  false, false, 1),
  ('Sick',         true,  false, false, 2),
  ('Personal',     true,  false, false, 3),
  ('Unpaid leave', false, false, false, 4),
  ('Leave early',  true,  true,  true,  5),
  ('Absence',      false, false, true,  6)
on conflict (name) do nothing;

update leave_types set single_day = true
 where name in ('Leave early', 'Absence') and single_day = false;

-- migrate existing requests to catalog names, then enforce the FK
update leave_requests set type = case type
  when 'vacation'    then 'Vacation'
  when 'sick'        then 'Sick'
  when 'personal'    then 'Personal'
  when 'unpaid'      then 'Unpaid leave'
  when 'early_leave' then 'Leave early'
  else type end
 where type in ('vacation','sick','personal','unpaid','early_leave');
alter table leave_requests drop constraint if exists leave_requests_type_check;
alter table leave_requests alter column type set default 'Vacation';
alter table leave_requests drop constraint if exists leave_requests_type_fkey;
alter table leave_requests add constraint leave_requests_type_fkey
  foreign key (type) references leave_types(name) on update cascade;

-- ---------------- 9. cover artwork for seeded content ------------
update case_studies set cover_url = '/covers/' || slug || '.svg'
 where cover_url is null
   and slug in ('logistics-erp', 'fintech-saas', 'field-app', 'support-copilot');
update blog_posts set cover_url = '/covers/blog-1.svg'
 where slug = 'choosing-boring-technology' and cover_url is null;
update blog_posts set cover_url = '/covers/blog-2.svg'
 where slug = 'erp-mvp-scope' and cover_url is null;
update blog_posts set cover_url = '/covers/blog-3.svg'
 where slug = 'realtime-when-it-matters' and cover_url is null;

-- ---------------- 10. public author card for blog posts ----------
-- Lets anonymous blog readers see an author's name, avatar and role
-- (profiles are RLS-restricted), exposing only non-sensitive fields.
create or replace function public_post_author(p_author uuid)
returns table (full_name text, avatar_url text, role_name text, role_display text)
language sql stable security definer set search_path = public as $$
  select p.full_name, p.avatar_url, r.name, r.display_name
    from profiles p
    join roles r on r.id = p.role_id
   where p.id = p_author
$$;
revoke all on function public_post_author(uuid) from public;
grant execute on function public_post_author(uuid) to anon, authenticated;

-- ---------------- 11. richer candidate applications --------------
alter table candidates add column if not exists country   text;
alter table candidates add column if not exists linkedin  text;
alter table candidates add column if not exists portfolio text;

-- ---------------- 12. job post slugs (pretty careers URLs) -------
alter table job_posts add column if not exists slug text;
-- backfill from title; the id fragment guarantees uniqueness.
update job_posts
   set slug = trim(both '-' from regexp_replace(lower(title), '[^a-z0-9]+', '-', 'g'))
              || '-' || substr(id::text, 1, 4)
 where slug is null;
create unique index if not exists job_posts_slug_key on job_posts (slug);
alter table job_posts alter column slug set not null;

-- ---------------- 13. salary: off the posting, onto the application
alter table job_posts  drop column if exists salary_range;
alter table candidates add column if not exists salary_range text;

-- ---------------- 14. rename social key twitter -> x -------------
update site_content
   set value = (value - 'twitter') || jsonb_build_object('x', coalesce(value ->> 'twitter', ''))
 where key = 'site.social' and value ? 'twitter';

-- ---------------- 15. own products section ----------------------
create table if not exists products (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text not null default '',
  image_url    text,
  url          text not null default '',
  sort_order   int not null default 0,
  is_published boolean not null default true
);
alter table products enable row level security;
drop policy if exists products_read on products;
create policy products_read on products for select
  using (is_published or has_perm('website','read'));
drop policy if exists products_write on products;
create policy products_write on products for all to authenticated
  using (has_perm('website','write')) with check (has_perm('website','write'));
-- seed d'Origami once (only if the table is still empty)
insert into products (title, description, url, sort_order, is_published)
select 'd''Origami',
       'Origami, reimagined digitally — explore, design and fold origami models in an interactive platform, free to start with premium plans.',
       'https://dorigami.com', 1, true
 where not exists (select 1 from products);

-- ---------------- 16. agentic development service ---------------
-- Listed first (sort_order 0); skipped if the slug already exists.
insert into services (slug, title, summary, description, icon, offerings, tech_intro, technologies, sort_order)
values
  ('agentic-development', 'Agentic Development', 'AI agents that plan, use your tools and get real work done.',
   'We design, build and run AI agents that carry out multi-step work across your systems - reading documents, calling APIs, updating records and handing off to people when judgment is needed. Every agent ships with scoped permissions, human approval for high-stakes actions, evaluation suites and production monitoring. We also build our own software with AI coding agents under senior engineering review, so you reach production faster without lowering the bar.',
   'network',
   '{Autonomous Workflow Agents,Multi-agent Systems,Tool and API Integration (MCP),Human-in-the-loop Controls,Agent Evaluation and Monitoring,AI-assisted Engineering}',
   'Agents built to be trusted in production - grounded, scoped, evaluated and observable:',
   '{Anthropic,OpenAI,MCP,LangGraph,Python,TypeScript,PostgreSQL}', 0)
on conflict (slug) do nothing;

-- ---------------- 17. agentic angle across all services --------
-- Additive: keeps each service's own description, offerings and
-- tech list, appends an agentic paragraph and items. Safe to re-run
-- (nothing is appended twice). Run after section 16.
update services set description = E'Most conversations about AI still start with a chatbot. Someone asks a question, the AI answers, and that is where it ends.\n\nAgentic systems go one step further. They don''t just answer. They act. An agent can read a document, decide what needs to happen, call the right system, update a record and report back, often across several tools in a single task.\n\nThat is a big change, and it is also where most of the risk lives. An agent that can act can also act wrongly. So when we build agents, we spend as much time on the boundaries as on the intelligence: what the agent is allowed to touch, when it has to ask a person first, and how we can see exactly what it did and why.\n\nWe usually start small. One workflow that takes real time today, with a clear definition of what a good result looks like. We build the agent, test it against real cases, and only then give it more responsibility.\n\nWe also use agents in our own work. Our engineers build with AI coding agents every day, under senior review, which lets us deliver faster without lowering the bar on quality.\n\nThe goal is not to replace people. It is to take the repetitive, multi-step work off their plate, so they can spend their time on the parts that actually need judgment.'
where slug = 'agentic-development';

-- web-development
update services set
  summary = 'Fast, reliable web platforms with AI agents built in where they save real work.',
  tech_intro = 'A versatile, battle-tested stack for responsive, secure and high-performance web applications, ready for agentic features from day one:',
  offerings = offerings || array(select x from unnest(array['In-product AI Agents']) x where x <> all(offerings)),
  technologies = technologies || array(select x from unnest(array['Anthropic', 'OpenAI']) x where x <> all(technologies))
where slug = 'web-development';
update services set description = description || E'\n\nMore and more, part of that system is an AI agent. An assistant that answers customers on the site, fills in a form for them, finds the right information or takes an action through the same APIs the rest of the platform uses. We build those agents into the product the same way we build everything else: carefully scoped, tested, and easy to switch off if they don''t help. We also use AI coding agents in our own work, under senior review, which lets us move faster without lowering the bar.'
where slug = 'web-development' and position('More and more, part of that system is an AI agent' in description) = 0;

-- mobile-apps
update services set
  summary = 'Native-quality iOS and Android apps with assistants that get things done.',
  tech_intro = 'One senior team for both stores - native quality and agent-ready backends from a shared codebase:',
  offerings = offerings || array(select x from unnest(array['In-app AI Assistants']) x where x <> all(offerings)),
  technologies = technologies || array(select x from unnest(array['Anthropic', 'OpenAI']) x where x <> all(technologies))
where slug = 'mobile-apps';
update services set description = description || E'\n\nThis is also where AI agents start to make a real difference. Instead of tapping through five screens, a user can simply say what they need, and an assistant inside the app books it, orders it or reports it through your backend. Done well, it doesn''t feel like a new feature. It feels like the app finally understands what the user came for.'
where slug = 'mobile-apps' and position('This is also where AI agents start to make a real difference' in description) = 0;

-- erp-development
update services set
  summary = 'Back-office systems with AI agents that take the routine work off your team.',
  tech_intro = 'Back-office systems live or die on data integrity and access control, agents included. Our ERP stack is built for both:',
  offerings = offerings || array(select x from unnest(array['Back-office AI Agents']) x where x <> all(offerings)),
  technologies = technologies || array(select x from unnest(array['Anthropic', 'LangGraph']) x where x <> all(technologies))
where slug = 'erp-development';
update services set description = description || E'\n\nThis is also where AI agents fit naturally. A lot of back-office work is routine: matching invoices, drafting purchase orders, answering the same staff questions, checking data for mistakes. We build agents that take on that work inside the ERP, with clear limits on what they can touch and a person approving anything that matters. The system stays familiar for the team. There is just less repetitive work in it.'
where slug = 'erp-development' and position('This is also where AI agents fit naturally' in description) = 0;

-- saas-development
update services set
  summary = 'Production SaaS with AI agents built into the product your customers use.',
  tech_intro = 'From prototype to production SaaS - tenancy, billing, agents and everything that decides whether it scales:',
  offerings = offerings || array(select x from unnest(array['AI Copilots and Agents', 'MCP Servers for Your API']) x where x <> all(offerings)),
  technologies = technologies || array(select x from unnest(array['Anthropic', 'MCP']) x where x <> all(technologies))
where slug = 'saas-development';
update services set description = description || E'\n\nToday, that growth also includes AI. Customers increasingly expect a product to do part of the work for them, not just give them screens to do it themselves. We build agentic features into SaaS products: copilots that help users get set up, agents that automate tasks inside the product, and MCP servers that let other AI tools work with your platform. They sit on the same solid foundation as everything else, so they grow with the product instead of being bolted on.'
where slug = 'saas-development' and position('Today, that growth also includes AI' in description) = 0;

-- ai-automation
update services set
  summary = 'LLM features, agents and workflow automation with measurable ROI.',
  tech_intro = 'AI features and agents grounded in company data with evaluation, not vibes. Our AI engineering stack:',
  offerings = array_replace(offerings, 'Internal Agents', 'Agentic Workflows') || array(select x from unnest(array['Evaluation and Monitoring']) x where x <> all(array_replace(offerings, 'Internal Agents', 'Agentic Workflows'))),
  technologies = technologies || array(select x from unnest(array['Anthropic', 'MCP']) x where x <> all(technologies))
where slug = 'ai-automation';
update services set description = description || E'\n\nMore and more of this work is now done by AI agents: systems that can read, decide and act across several tools, not just answer a question. Agentic development is one of our core strengths, and we use it carefully. Every agent we build has clear limits on what it can do, a person in the loop for decisions that matter, and testing and monitoring so you can see exactly how well it works.'
where slug = 'ai-automation' and position('More and more of this work is now done by AI agents: systems that can read, decide and act across several tools, not just answer a question' in description) = 0;

-- cloud-devops
update services set
  summary = 'Infrastructure that deploys itself, pages no one and runs your agents safely.',
  tech_intro = 'Infrastructure that deploys itself and pages no one - for apps and agents alike:',
  offerings = offerings || array(select x from unnest(array['Agent Hosting and Sandboxing']) x where x <> all(offerings)),
  technologies = technologies
where slug = 'cloud-devops';
update services set description = description || E'\n\nThe same applies to AI agents. When agents start taking real actions, the infrastructure behind them matters as much as the model. We run agent workloads with sandboxed tool access, secrets kept out of prompts, tracing for every step and spending limits on model usage, so agents stay as predictable as the rest of the system.'
where slug = 'cloud-devops' and position('The same applies to AI agents' in description) = 0;
