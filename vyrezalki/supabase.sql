-- Вырезалки на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.vyrezalki_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 50000000),
    best_flakes int not null default 0 check (best_flakes between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists vyrezalki_scores_score on public.vyrezalki_scores (best_score desc);
create index if not exists vyrezalki_scores_flakes on public.vyrezalki_scores (best_flakes desc);

alter table public.vyrezalki_scores enable row level security;

drop policy if exists "vyrezalki_scores_select_all" on public.vyrezalki_scores;
create policy "vyrezalki_scores_select_all"
    on public.vyrezalki_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. За снежинку — не больше 400 очков.
create or replace function public.vyrezalki_submit(new_score int, new_flakes int)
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
    if new_flakes < 0 or new_flakes > 100000 or new_score < 0 or new_score > new_flakes * 400 then
        raise exception 'Неверный результат';
    end if;
    insert into public.vyrezalki_scores (user_id, username, best_score, best_flakes)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_flakes)
    on conflict (user_id) do update
        set best_score = greatest(public.vyrezalki_scores.best_score, excluded.best_score),
            best_flakes = greatest(public.vyrezalki_scores.best_flakes, excluded.best_flakes),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.vyrezalki_scores.best_score or excluded.best_flakes > public.vyrezalki_scores.best_flakes then now() else public.vyrezalki_scores.updated_at end;
end;
$$;

revoke all on function public.vyrezalki_submit(int, int) from public;
grant execute on function public.vyrezalki_submit(int, int) to authenticated;
