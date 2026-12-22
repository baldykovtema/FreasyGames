-- Маяк на FreasyGames: таблицы лидеров по очкам за одну вахту и по кораблям, проведённым в гавань.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.mayak_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_ships int not null default 0 check (best_ships between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists mayak_scores_score on public.mayak_scores (best_score desc);
create index if not exists mayak_scores_ships on public.mayak_scores (best_ships desc);

alter table public.mayak_scores enable row level security;

drop policy if exists "mayak_scores_select_all" on public.mayak_scores;
create policy "mayak_scores_select_all"
    on public.mayak_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.mayak_submit(new_score int, new_ships int)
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
    if new_score < 0 or new_score > 5000000 or new_ships < 0 or new_ships > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.mayak_scores (user_id, username, best_score, best_ships)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_ships)
    on conflict (user_id) do update
        set best_score = greatest(public.mayak_scores.best_score, excluded.best_score),
            best_ships = greatest(public.mayak_scores.best_ships, excluded.best_ships),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.mayak_scores.best_score
                                or excluded.best_ships > public.mayak_scores.best_ships then now()
                              else public.mayak_scores.updated_at end;
end;
$$;

revoke all on function public.mayak_submit(int, int) from public;
grant execute on function public.mayak_submit(int, int) to authenticated;
