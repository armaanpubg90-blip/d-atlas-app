create type public.app_role as enum ('admin', 'moderator', 'user');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);

grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;

alter table public.user_roles enable row level security;

create policy user_roles_select_own on public.user_roles
  for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles where user_id = _user_id and role = _role
  )
$$;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_name text not null,
  visitor_id text not null,
  session_id text not null,
  path text,
  referrer_host text,
  signed_in boolean not null default (auth.uid() is not null),
  constraint analytics_events_name_check check (event_name in ('page_view', 'session_ping', 'habit_completed', 'sleep_logged', 'quote_shown')),
  constraint analytics_events_visitor_check check (visitor_id ~ '^[A-Za-z0-9-]{16,40}$'),
  constraint analytics_events_session_check check (session_id ~ '^[A-Za-z0-9-]{16,40}$'),
  constraint analytics_events_path_check check (path is null or path ~ '^/[a-z0-9/-]{0,60}$'),
  constraint analytics_events_referrer_check check (referrer_host is null or referrer_host ~ '^[a-z0-9.-]{1,100}$')
);

comment on table public.analytics_events is 'Anonymous aggregate usage events. Never add user ids, names, emails or record contents. Rows older than 180 days are pruned by trigger.';

create index analytics_events_created_at_idx on public.analytics_events (created_at);

grant insert (event_name, visitor_id, session_id, path, referrer_host) on public.analytics_events to anon, authenticated;
grant select on public.analytics_events to authenticated;
grant all on public.analytics_events to service_role;

alter table public.analytics_events enable row level security;

create policy analytics_events_insert_allowed on public.analytics_events
  for insert to anon, authenticated
  with check (event_name in ('page_view', 'session_ping', 'habit_completed', 'sleep_logged', 'quote_shown'));

create policy analytics_events_select_admin on public.analytics_events
  for select to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.prune_analytics_events()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if random() < 0.02 then
    delete from public.analytics_events where created_at < now() - interval '180 days';
  end if;
  return null;
end
$$;

revoke execute on function public.prune_analytics_events() from public, anon, authenticated;

create trigger analytics_events_prune
  after insert on public.analytics_events
  for each statement execute function public.prune_analytics_events();

create or replace function public.admin_analytics_summary(_from date, _to date)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  result jsonb;
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if _from is null or _to is null or _to < _from or _to - _from > 366 then
    raise exception 'invalid date range' using errcode = '22023';
  end if;

  with ev as (
    select e.*, (e.created_at at time zone 'utc')::date as day
    from public.analytics_events e
    where e.created_at >= (_from::timestamp at time zone 'utc')
      and e.created_at < ((_to + 1)::timestamp at time zone 'utc')
  ),
  sess as (
    select session_id, min(created_at) as started, max(created_at) as ended,
           bool_or(signed_in) as signed_in, max(referrer_host) as ref
    from ev group by session_id
  ),
  daily as (
    select day, count(distinct visitor_id) as visitors,
           count(*) filter (where event_name = 'page_view') as pageviews
    from ev group by day
  )
  select jsonb_build_object(
    'visitors', (select coalesce(sum(visitors), 0) from daily),
    'pageviews', (select count(*) from ev where event_name = 'page_view'),
    'sessions', (select count(*) from sess),
    'signed_in_sessions', (select count(*) from sess where signed_in),
    'avg_session_seconds', (select round(avg(extract(epoch from ended - started))) from sess),
    'events', (select coalesce(jsonb_object_agg(event_name, n), '{}'::jsonb)
               from (select event_name, count(*) as n from ev
                     where event_name not in ('page_view', 'session_ping') group by event_name) x),
    'referrers', (select coalesce(jsonb_agg(jsonb_build_object('host', host, 'sessions', n) order by n desc, host), '[]'::jsonb)
                  from (select coalesce(ref, '') as host, count(*) as n from sess group by 1 order by n desc, 1 limit 8) r),
    'pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', n) order by n desc, path), '[]'::jsonb)
              from (select path, count(*) as n from ev
                    where event_name = 'page_view' and path is not null group by path order by n desc, path limit 8) p),
    'daily', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'visitors', visitors, 'pageviews', pageviews) order by day), '[]'::jsonb) from daily)
  ) into result;
  return result;
end
$$;

revoke execute on function public.admin_analytics_summary(date, date) from public, anon;
grant execute on function public.admin_analytics_summary(date, date) to authenticated, service_role;