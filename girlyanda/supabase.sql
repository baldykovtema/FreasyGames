-- Гирлянда на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.girlyanda_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_level int not null default 0 check (best_level between 0 and 100000),
    best_stars int not null default 0 check (best_stars between 0 and 300000),
    updated_at timestamptz not null default now()
);

create index if not exists girlyanda_scores_level on public.girlyanda_scores (best_level desc);
create index if not exists girlyanda_scores_stars on public.girlyanda_scores (best_stars desc);

alter table public.girlyanda_scores enable row level security;

drop policy if exists "girlyanda_scores_select_all" on public.girlyanda_scores;
create policy "girlyanda_scores_select_all"
    on public.girlyanda_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. За уровень — не больше трёх звёзд.
create or replace function public.girlyanda_submit(new_level int, new_stars int)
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
    if new_level < 0 or new_level > 100000 or new_stars < 0 or new_stars > new_level * 3 then
        raise exception 'Неверный результат';
    end if;
    insert into public.girlyanda_scores (user_id, username, best_level, best_stars)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_level, new_stars)
    on conflict (user_id) do update
        set best_level = greatest(public.girlyanda_scores.best_level, excluded.best_level),
            best_stars = greatest(public.girlyanda_scores.best_stars, excluded.best_stars),
            username = excluded.username,
            updated_at = case when excluded.best_level > public.girlyanda_scores.best_level or excluded.best_stars > public.girlyanda_scores.best_stars then now() else public.girlyanda_scores.updated_at end;
end;
$$;

revoke all on function public.girlyanda_submit(int, int) from public;
grant execute on function public.girlyanda_submit(int, int) to authenticated;
