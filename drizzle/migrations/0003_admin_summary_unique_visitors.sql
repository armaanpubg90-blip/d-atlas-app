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
    'visitors', (select count(distinct visitor_id) from ev),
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