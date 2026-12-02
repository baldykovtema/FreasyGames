-- Кёрлинг на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.kerling_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_wins int not null default 0 check (best_wins between 0 and 100000),
    best_points int not null default 0 check (best_points between 0 and 60),
    updated_at timestamptz not null default now()
);

create index if not exists kerling_scores_wins on public.kerling_scores (best_wins desc);
create index if not exists kerling_scores_points on public.kerling_scores (best_points desc);

alter table public.kerling_scores enable row level security;

drop policy if exists "kerling_scores_select_all" on public.kerling_scores;
create policy "kerling_scores_select_all"
    on public.kerling_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. За энд — не больше 4 очков, эндов не больше шести: очков за партию не больше 24.
create or replace function public.kerling_submit(new_wins int, new_points int)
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
    if new_wins < 0 or new_wins > 100000 or new_points < 0 or new_points > 24 then
        raise exception 'Неверный результат';
    end if;
    insert into public.kerling_scores (user_id, username, best_wins, best_points)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_wins, new_points)
    on conflict (user_id) do update
        set best_wins = greatest(public.kerling_scores.best_wins, excluded.best_wins),
            best_points = greatest(public.kerling_scores.best_points, excluded.best_points),
            username = excluded.username,
            updated_at = case when excluded.best_wins > public.kerling_scores.best_wins or excluded.best_points > public.kerling_scores.best_points then now() else public.kerling_scores.updated_at end;
end;
$$;

revoke all on function public.kerling_submit(int, int) from public;
grant execute on function public.kerling_submit(int, int) to authenticated;
