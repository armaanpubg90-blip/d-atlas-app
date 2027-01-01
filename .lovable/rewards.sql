CREATE TABLE public.reward_accounts (user_id uuid PRIMARY KEY, timezone text NOT NULL, rest_balance integer NOT NULL DEFAULT 0, rest_earned integer NOT NULL DEFAULT 0, selected_title text, accent text NOT NULL DEFAULT 'sand', atlas_theme boolean NOT NULL DEFAULT false);
CREATE TABLE public.reward_entries (user_id uuid NOT NULL, kind text NOT NULL, entry_key text NOT NULL, entry_date date NOT NULL, entered_at timestamptz NOT NULL, PRIMARY KEY(user_id,kind,entry_key));
CREATE INDEX reward_entries_user_date ON public.reward_entries(user_id,entry_date);
CREATE TABLE public.reward_days (user_id uuid NOT NULL, day date NOT NULL, points integer NOT NULL, PRIMARY KEY(user_id,day));
CREATE TABLE public.reward_awards (user_id uuid NOT NULL, award text NOT NULL, earned_at timestamptz NOT NULL DEFAULT now(), seen_at timestamptz, PRIMARY KEY(user_id,award));
CREATE TABLE public.reward_rest_days (user_id uuid NOT NULL, day date NOT NULL, PRIMARY KEY(user_id,day));
CREATE TABLE public.custom_quotes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), text text NOT NULL, author text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX custom_quotes_user_created ON public.custom_quotes(user_id,created_at DESC);
GRANT SELECT ON public.reward_accounts, public.reward_entries, public.reward_days, public.reward_awards, public.reward_rest_days TO authenticated;
GRANT ALL ON public.reward_accounts, public.reward_entries, public.reward_days, public.reward_awards, public.reward_rest_days, public.custom_quotes TO service_role;
GRANT SELECT,INSERT,DELETE ON public.custom_quotes TO authenticated;
ALTER TABLE public.reward_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_awards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_rest_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_quotes ENABLE ROW LEVEL SECURITY;
CREATE POLICY reward_accounts_own ON public.reward_accounts FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY reward_entries_own ON public.reward_entries FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY reward_days_own ON public.reward_days FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY reward_awards_own ON public.reward_awards FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY reward_rest_days_own ON public.reward_rest_days FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY custom_quotes_own_read ON public.custom_quotes FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY custom_quotes_own_delete ON public.custom_quotes FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY custom_quotes_unlocked_insert ON public.custom_quotes FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND EXISTS(SELECT 1 FROM public.reward_awards WHERE user_id=(select auth.uid()) AND award='Disciplined') AND length(text) BETWEEN 1 AND 500 AND length(author)<=100);
CREATE FUNCTION public.capture_reward_entry() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE k text; d date; ek text;
BEGIN
IF TG_TABLE_NAME='habit_completions' THEN k:='habit';d:=NEW.completed_on;ek:=NEW.habit_id::text||':'||d::text;
ELSIF TG_TABLE_NAME='activity_logs' THEN IF NEW.kind<>'exercise' THEN RETURN NEW; END IF;k:='exercise';d:=NEW.activity_date;ek:=NEW.id::text;
ELSIF TG_TABLE_NAME='journal_entries' THEN k:='journal';d:=NEW.entry_date;ek:=NEW.id::text;
ELSIF TG_TABLE_NAME='reading_sessions' THEN k:='reading';d:=NEW.session_date;ek:=NEW.id::text;
ELSE k:='sleep';d:=NEW.sleep_date;ek:=d::text; END IF;
INSERT INTO public.reward_entries VALUES(NEW.user_id,k,ek,d,clock_timestamp()) ON CONFLICT DO NOTHING;
RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.capture_reward_entry() FROM public,anon,authenticated;
CREATE TRIGGER reward_capture_habit AFTER INSERT ON public.habit_completions FOR EACH ROW EXECUTE FUNCTION public.capture_reward_entry();
CREATE TRIGGER reward_capture_exercise AFTER INSERT ON public.activity_logs FOR EACH ROW EXECUTE FUNCTION public.capture_reward_entry();
CREATE TRIGGER reward_capture_journal AFTER INSERT ON public.journal_entries FOR EACH ROW EXECUTE FUNCTION public.capture_reward_entry();
CREATE TRIGGER reward_capture_reading AFTER INSERT ON public.reading_sessions FOR EACH ROW EXECUTE FUNCTION public.capture_reward_entry();
CREATE TRIGGER reward_capture_sleep AFTER INSERT ON public.sleep_logs FOR EACH ROW EXECUTE FUNCTION public.capture_reward_entry();
INSERT INTO public.reward_entries SELECT user_id,'habit',habit_id::text||':'||completed_on::text,completed_on,min(created_at) FROM public.habit_completions GROUP BY user_id,habit_id,completed_on ON CONFLICT DO NOTHING;
INSERT INTO public.reward_entries SELECT user_id,'exercise',id::text,activity_date,created_at FROM public.activity_logs WHERE kind='exercise' ON CONFLICT DO NOTHING;
INSERT INTO public.reward_entries SELECT user_id,'journal',id::text,entry_date,created_at FROM public.journal_entries ON CONFLICT DO NOTHING;
INSERT INTO public.reward_entries SELECT user_id,'reading',id::text,session_date,created_at FROM public.reading_sessions ON CONFLICT DO NOTHING;
INSERT INTO public.reward_entries SELECT user_id,'sleep',sleep_date::text,sleep_date,created_at FROM public.sleep_logs ON CONFLICT DO NOTHING;
CREATE FUNCTION public.reward_daily_points(_habits integer,_exercise boolean,_journal boolean,_reading boolean,_sleep boolean) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT least(greatest(_habits,0),5)*10 + CASE WHEN _exercise THEN 20 ELSE 0 END + CASE WHEN _journal THEN 15 ELSE 0 END + CASE WHEN _reading THEN 15 ELSE 0 END + CASE WHEN _sleep THEN 10 ELSE 0 END $$;
REVOKE ALL ON FUNCTION public.reward_daily_points(integer,boolean,boolean,boolean,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.reward_daily_points(integer,boolean,boolean,boolean,boolean) TO authenticated,service_role;
CREATE FUNCTION public.my_rewards(_timezone text DEFAULT 'UTC',_rest date DEFAULT NULL,_title text DEFAULT NULL,_accent text DEFAULT NULL,_theme boolean DEFAULT NULL,_ack boolean DEFAULT false) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE u uuid:=auth.uid(); tz text; t date; total integer; completed integer; best integer:=0; current_run integer:=0; run integer:=0; prev date; d date; earned integer; balance integer; titles jsonb; rank_name text; allowed text[];
BEGIN
IF u IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=_timezone) THEN RAISE EXCEPTION 'Invalid timezone'; END IF;
INSERT INTO public.reward_accounts(user_id,timezone) VALUES(u,_timezone) ON CONFLICT DO NOTHING;
SELECT timezone,rest_balance INTO tz,balance FROM public.reward_accounts WHERE user_id=u FOR UPDATE;
t:=(clock_timestamp() AT TIME ZONE tz)::date;
INSERT INTO public.reward_days(user_id,day,points)
SELECT u,entry_date,public.reward_daily_points(count(*) FILTER(WHERE kind='habit')::integer,bool_or(kind='exercise'),bool_or(kind='journal'),bool_or(kind='reading'),bool_or(kind='sleep')) FROM public.reward_entries WHERE user_id=u AND entry_date<=t AND (entered_at AT TIME ZONE tz)::date BETWEEN entry_date AND entry_date+2 GROUP BY entry_date
ON CONFLICT(user_id,day) DO UPDATE SET points=greatest(reward_days.points,EXCLUDED.points);
SELECT coalesce(sum(points),0)::integer INTO total FROM public.reward_days WHERE user_id=u;
INSERT INTO public.reward_awards(user_id,award) SELECT u,name FROM (VALUES('Starter',0),('Steady',500),('Disciplined',1500),('Relentless',4000),('Master',9000),('Atlas',20000)) r(name,threshold) WHERE total>=threshold ON CONFLICT DO NOTHING;
SELECT count(DISTINCT completed_on)::integer INTO completed FROM public.habit_completions WHERE user_id=u AND completed_on<=t;
SELECT rest_earned INTO earned FROM public.reward_accounts WHERE user_id=u;
IF completed/14>earned THEN balance:=least(2,balance+completed/14-earned);UPDATE public.reward_accounts SET rest_balance=balance,rest_earned=completed/14 WHERE user_id=u; END IF;
IF _rest IS NOT NULL THEN
IF _rest<>t-1 OR balance<1 OR EXISTS(SELECT 1 FROM public.habit_completions WHERE user_id=u AND completed_on=_rest) OR EXISTS(SELECT 1 FROM public.reward_rest_days WHERE user_id=u AND day=_rest) OR NOT (EXISTS(SELECT 1 FROM public.habit_completions WHERE user_id=u AND completed_on=_rest-1) OR EXISTS(SELECT 1 FROM public.reward_rest_days WHERE user_id=u AND day=_rest-1)) THEN RAISE EXCEPTION 'A rest day can protect yesterday only when it follows your streak and you have a rest day available'; END IF;
INSERT INTO public.reward_rest_days VALUES(u,_rest);balance:=balance-1;UPDATE public.reward_accounts SET rest_balance=balance WHERE user_id=u;
END IF;
FOR d IN SELECT completed_on FROM public.habit_completions WHERE user_id=u AND completed_on<=t UNION SELECT day FROM public.reward_rest_days WHERE user_id=u AND day<=t ORDER BY 1 LOOP
IF prev=d-1 THEN run:=run+1; ELSE run:=1; END IF;best:=greatest(best,run);prev:=d;
END LOOP;
IF prev>=t-1 THEN current_run:=run; END IF;
INSERT INTO public.reward_awards(user_id,award) SELECT u,name FROM (VALUES('Ember',3),('Anchor',7),('Iron Will',14),('Momentum',30),('Unbroken',60),('Summit',100)) r(name,threshold) WHERE best>=threshold ON CONFLICT DO NOTHING;
SELECT coalesce(jsonb_agg(name),'[]'::jsonb) INTO titles FROM (
SELECT 'The Climber' AS name WHERE (SELECT count(DISTINCT completed_on) FROM public.habit_completions WHERE user_id=u AND completed_on BETWEEN t-29 AND t)>=25
UNION ALL SELECT 'The Limit Breaker' WHERE (SELECT count(*) FROM public.activity_logs WHERE user_id=u AND kind='exercise' AND activity_date BETWEEN t-29 AND t)>=16
UNION ALL SELECT 'The Scholar' WHERE (SELECT count(DISTINCT session_date) FROM public.reading_sessions WHERE user_id=u AND session_date BETWEEN t-29 AND t)>=20
UNION ALL SELECT 'The Still Mind' WHERE (SELECT count(DISTINCT entry_date) FROM public.journal_entries WHERE user_id=u AND entry_date BETWEEN t-29 AND t)>=20
UNION ALL SELECT 'The Dawn Keeper' WHERE (SELECT count(DISTINCT sleep_date) FROM public.sleep_logs WHERE user_id=u AND hours>=7 AND sleep_date BETWEEN t-29 AND t)>=25
) q;
IF _title IS NOT NULL THEN IF _title<>'' AND NOT (titles ? _title) THEN RAISE EXCEPTION 'Title is not currently earned'; END IF; UPDATE public.reward_accounts SET selected_title=nullif(_title,'') WHERE user_id=u; END IF;
IF _accent IS NOT NULL THEN
allowed:=ARRAY['sand'];IF EXISTS(SELECT 1 FROM public.reward_awards WHERE user_id=u AND award='Steady') THEN allowed:=ARRAY['sand','sage','slate']; END IF;
IF NOT _accent=ANY(allowed) THEN RAISE EXCEPTION 'Accent is not unlocked'; END IF;UPDATE public.reward_accounts SET accent=_accent WHERE user_id=u;
END IF;
IF _theme IS NOT NULL THEN IF _theme AND NOT EXISTS(SELECT 1 FROM public.reward_awards WHERE user_id=u AND award='Atlas') THEN RAISE EXCEPTION 'Atlas theme is not unlocked'; END IF;UPDATE public.reward_accounts SET atlas_theme=_theme WHERE user_id=u; END IF;
IF _ack THEN UPDATE public.reward_awards SET seen_at=now() WHERE user_id=u AND seen_at IS NULL; END IF;
SELECT name INTO rank_name FROM (VALUES('Starter',0),('Steady',500),('Disciplined',1500),('Relentless',4000),('Master',9000),('Atlas',20000)) r(name,threshold) WHERE total>=threshold ORDER BY threshold DESC LIMIT 1;
RETURN jsonb_build_object('total',total,'today',t,'daily',coalesce((SELECT points FROM public.reward_days WHERE user_id=u AND day=t),0),'rank',rank_name,'streak',current_run,'best',best,'completedDays',completed,'restBalance',balance,'titles',titles,'account',(SELECT to_jsonb(a)-'user_id' FROM public.reward_accounts a WHERE user_id=u),'awards',coalesce((SELECT jsonb_agg(to_jsonb(a)-'user_id' ORDER BY earned_at,award) FROM public.reward_awards a WHERE user_id=u),'[]'::jsonb),'history',coalesce((SELECT jsonb_agg(jsonb_build_object('day',day,'state',state) ORDER BY day) FROM (SELECT DISTINCT completed_on AS day,'done' AS state FROM public.habit_completions WHERE user_id=u AND completed_on BETWEEN t-29 AND t UNION ALL SELECT day,'rest' FROM public.reward_rest_days WHERE user_id=u AND day BETWEEN t-29 AND t) h),'[]'::jsonb));
END $$;
REVOKE ALL ON FUNCTION public.my_rewards(text,date,text,text,boolean,boolean) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.my_rewards(text,date,text,text,boolean,boolean) TO authenticated,service_role;
