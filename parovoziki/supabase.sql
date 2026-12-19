-- Паровозики на FreasyGames: таблицы лидеров по очкам за одну игру и по доехавшим поездам.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.parovoziki_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_trains int not null default 0 check (best_trains between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists parovoziki_scores_score on public.parovoziki_scores (best_score desc);
create index if not exists parovoziki_scores_trains on public.parovoziki_scores (best_trains desc);

alter table public.parovoziki_scores enable row level security;

drop policy if exists "parovoziki_scores_select_all" on public.parovoziki_scores;
create policy "parovoziki_scores_select_all"
    on public.parovoziki_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.parovoziki_submit(new_score int, new_trains int)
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
    if new_score < 0 or new_score > 5000000 or new_trains < 0 or new_trains > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.parovoziki_scores (user_id, username, best_score, best_trains)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_trains)
    on conflict (user_id) do update
        set best_score = greatest(public.parovoziki_scores.best_score, excluded.best_score),
            best_trains = greatest(public.parovoziki_scores.best_trains, excluded.best_trains),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.parovoziki_scores.best_score
                                or excluded.best_trains > public.parovoziki_scores.best_trains then now()
                              else public.parovoziki_scores.updated_at end;
end;
$$;

revoke all on function public.parovoziki_submit(int, int) from public;
grant execute on function public.parovoziki_submit(int, int) to authenticated;
