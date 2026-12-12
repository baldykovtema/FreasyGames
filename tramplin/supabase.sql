-- Трамплин на FreasyGames: таблицы лидеров по очкам за соревнования и по самому дальнему прыжку.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.
-- Обе величины хранятся в десятых: 274.7 очка → 2747, 129.0 м → 1290.

create table if not exists public.tramplin_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 6000),
    best_dist int not null default 0 check (best_dist between 0 and 1600),
    updated_at timestamptz not null default now()
);

create index if not exists tramplin_scores_score on public.tramplin_scores (best_score desc);
create index if not exists tramplin_scores_dist on public.tramplin_scores (best_dist desc);

alter table public.tramplin_scores enable row level security;

drop policy if exists "tramplin_scores_select_all" on public.tramplin_scores;
create policy "tramplin_scores_select_all"
    on public.tramplin_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Два прыжка дают не больше ~320 очков,
-- а дальше 140 м с этого трамплина не улететь.
create or replace function public.tramplin_submit(new_score int, new_dist int)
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
    if new_score < 0 or new_score > 4000 or new_dist < 0 or new_dist > 1450 then
        raise exception 'Неверный результат';
    end if;
    insert into public.tramplin_scores (user_id, username, best_score, best_dist)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_dist)
    on conflict (user_id) do update
        set best_score = greatest(public.tramplin_scores.best_score, excluded.best_score),
            best_dist = greatest(public.tramplin_scores.best_dist, excluded.best_dist),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.tramplin_scores.best_score
                                or excluded.best_dist > public.tramplin_scores.best_dist then now()
                              else public.tramplin_scores.updated_at end;
end;
$$;

revoke all on function public.tramplin_submit(int, int) from public;
grant execute on function public.tramplin_submit(int, int) to authenticated;
