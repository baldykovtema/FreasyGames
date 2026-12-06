-- Сосульки на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.sosulki_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_streak int not null default 0 check (best_streak between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists sosulki_scores_score on public.sosulki_scores (best_score desc);
create index if not exists sosulki_scores_streak on public.sosulki_scores (best_streak desc);

alter table public.sosulki_scores enable row level security;

drop policy if exists "sosulki_scores_select_all" on public.sosulki_scores;
create policy "sosulki_scores_select_all"
    on public.sosulki_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Серия — сколько сосулек сбито подряд без промаха.
create or replace function public.sosulki_submit(new_score int, new_streak int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
begin
    if uid is null then
        raise exception 'Нужно войти в аккаунт';
    end if;
    if new_score < 0 or new_score > 10000000 or new_streak < 0 or new_streak > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.sosulki_scores (user_id, username, best_score, best_streak)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_streak)
    on conflict (user_id) do update
        set best_score = greatest(public.sosulki_scores.best_score, excluded.best_score),
            best_streak = greatest(public.sosulki_scores.best_streak, excluded.best_streak),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.sosulki_scores.best_score or excluded.best_streak > public.sosulki_scores.best_streak then now() else public.sosulki_scores.updated_at end;
end;
$$;

revoke all on function public.sosulki_submit(int, int) from public;
grant execute on function public.sosulki_submit(int, int) to authenticated;
