-- Биатлон на FreasyGames: таблицы лидеров по очкам за гонку и по лучшему времени спринта.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.biatlon_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 100000),
    best_time int check (best_time between 300 and 360000),
    updated_at timestamptz not null default now()
);

create index if not exists biatlon_scores_score on public.biatlon_scores (best_score desc);
create index if not exists biatlon_scores_time on public.biatlon_scores (best_time asc);

alter table public.biatlon_scores enable row level security;

drop policy if exists "biatlon_scores_select_all" on public.biatlon_scores;
create policy "biatlon_scores_select_all"
    on public.biatlon_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. new_time — время гонки в десятых долях секунды:
-- три круга по 300 м со стрельбой быстрее 30 секунд не пробежать.
create or replace function public.biatlon_submit(new_score int, new_time int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    t int := nullif(new_time, 0);
begin
    if uid is null then
        raise exception 'Нужно войти в аккаунт';
    end if;
    if new_score < 0 or new_score > 100000 or (t is not null and (t < 300 or t > 360000)) then
        raise exception 'Неверный результат';
    end if;
    insert into public.biatlon_scores (user_id, username, best_score, best_time)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, t)
    on conflict (user_id) do update
        set best_score = greatest(public.biatlon_scores.best_score, excluded.best_score),
            best_time = case when t is null then public.biatlon_scores.best_time
                             else least(coalesce(public.biatlon_scores.best_time, t), t) end,
            username = excluded.username,
            updated_at = case when excluded.best_score > public.biatlon_scores.best_score
                                or (t is not null and t < coalesce(public.biatlon_scores.best_time, t + 1)) then now()
                              else public.biatlon_scores.updated_at end;
end;
$$;

revoke all on function public.biatlon_submit(int, int) from public;
grant execute on function public.biatlon_submit(int, int) to authenticated;
