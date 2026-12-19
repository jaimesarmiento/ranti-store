-- Shopping assistant (AI chat on the store). The admin panel sets how many AI
-- answers the whole store may give per day; the server counts them here, per
-- day (Lima time) for the store and for each visitor. The hard maximum of 100
-- is part of the table, so not even an admin account can go past it.

create table public.assistant_settings (
  id boolean primary key default true check (id),
  daily_limit int not null default 100 check (daily_limit between 0 and 100)
);

insert into public.assistant_settings default values;

-- visitor = keyed hash of the visitor's IP that changes every day ('' = the
-- whole store). Only the server reads or writes it.
create table public.assistant_usage (
  day date not null,
  visitor text not null,
  answers int not null default 0 check (answers >= 0),
  primary key (day, visitor)
);

alter table public.assistant_settings enable row level security;
alter table public.assistant_usage enable row level security;

create policy "assistant_settings: staff lee" on public.assistant_settings for select
  using (public.is_staff());
create policy "assistant_settings: admin actualiza" on public.assistant_settings for update
  using (public.is_admin()) with check (public.is_admin());

revoke all on public.assistant_settings, public.assistant_usage from anon, authenticated;
grant select on public.assistant_settings to authenticated;
grant update (daily_limit) on public.assistant_settings to authenticated;
grant all on public.assistant_settings, public.assistant_usage to service_role;

-- Takes one AI answer from today's quota. Returns 'ok', 'store_limit' or
-- 'visitor_limit'. The settings row is locked so two requests at the same time
-- cannot both take the last answer.
create function public.assistant_take_answer(p_visitor text, p_per_visitor int)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_day date := (now() at time zone 'America/Lima')::date;
  v_limit int;
  v_store int;
  v_mine int;
begin
  if coalesce(p_visitor, '') = '' then
    raise exception 'visitor required';
  end if;

  select daily_limit into v_limit from public.assistant_settings for update;

  select answers into v_store from public.assistant_usage where day = v_day and visitor = '';
  if coalesce(v_store, 0) >= least(coalesce(v_limit, 0), 100) then
    return 'store_limit';
  end if;

  select answers into v_mine from public.assistant_usage where day = v_day and visitor = p_visitor;
  if coalesce(v_mine, 0) >= p_per_visitor then
    return 'visitor_limit';
  end if;

  insert into public.assistant_usage (day, visitor, answers)
  values (v_day, '', 1), (v_day, p_visitor, 1)
  on conflict (day, visitor) do update set answers = public.assistant_usage.answers + 1;

  -- Old counters are useless: keep one week for the panel
  delete from public.assistant_usage where day < v_day - 7;
  return 'ok';
end;
$$;

-- Gives back an answer whose AI call failed, so the visitor does not lose it.
create function public.assistant_return_answer(p_visitor text)
returns void
language sql
set search_path = ''
as $$
  update public.assistant_usage
  set answers = answers - 1
  where day = (now() at time zone 'America/Lima')::date
    and visitor in ('', p_visitor)
    and answers > 0;
$$;

-- Answers given today, for the admin panel (demo account included).
create function public.assistant_answers_today()
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_staff() then coalesce((
    select answers from public.assistant_usage
    where day = (now() at time zone 'America/Lima')::date and visitor = ''
  ), 0) end;
$$;

revoke execute on function public.assistant_take_answer(text, int) from public, anon, authenticated;
revoke execute on function public.assistant_return_answer(text) from public, anon, authenticated;
revoke execute on function public.assistant_answers_today() from public, anon;
grant execute on function public.assistant_take_answer(text, int) to service_role;
grant execute on function public.assistant_return_answer(text) to service_role;
grant execute on function public.assistant_answers_today() to authenticated;
