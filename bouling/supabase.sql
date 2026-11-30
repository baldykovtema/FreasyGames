-- Боулинг на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.bouling_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 300),
    best_strikes int not null default 0 check (best_strikes between 0 and 12),
    updated_at timestamptz not null default now()
);

create index if not exists bouling_scores_score on public.bouling_scores (best_score desc);
create index if not exists bouling_scores_strikes on public.bouling_scores (best_strikes desc);

alter table public.bouling_scores enable row level security;

drop policy if exists "bouling_scores_select_all" on public.bouling_scores;
create policy "bouling_scores_select_all"
    on public.bouling_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Игра — десять фреймов: не больше 300 очков и 12 страйков, каждый страйк — хотя бы 10 очков.
create or replace function public.bouling_submit(new_score int, new_strikes int)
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
    if new_score < 0 or new_score > 300 or new_strikes < 0 or new_strikes > 12 or new_score < new_strikes * 10 then
        raise exception 'Неверный результат';
    end if;
    insert into public.bouling_scores (user_id, username, best_score, best_strikes)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_strikes)
    on conflict (user_id) do update
        set best_score = greatest(public.bouling_scores.best_score, excluded.best_score),
            best_strikes = greatest(public.bouling_scores.best_strikes, excluded.best_strikes),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.bouling_scores.best_score or excluded.best_strikes > public.bouling_scores.best_strikes then now() else public.bouling_scores.updated_at end;
end;
$$;

revoke all on function public.bouling_submit(int, int) from public;
grant execute on function public.bouling_submit(int, int) to authenticated;
