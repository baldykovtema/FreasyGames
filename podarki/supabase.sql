-- Подарки на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.podarki_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_houses int not null default 0 check (best_houses between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists podarki_scores_score on public.podarki_scores (best_score desc);
create index if not exists podarki_scores_houses on public.podarki_scores (best_houses desc);

alter table public.podarki_scores enable row level security;

drop policy if exists "podarki_scores_select_all" on public.podarki_scores;
create policy "podarki_scores_select_all"
    on public.podarki_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. За один дом — не больше 20 очков × 3 за золотую звезду × 5 за серию, то есть 300.
create or replace function public.podarki_submit(new_score int, new_houses int)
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
    if new_score < 0 or new_score > 10000000 or new_houses < 0 or new_houses > 100000 or new_score > (new_houses + 1) * 300 then
        raise exception 'Неверный результат';
    end if;
    insert into public.podarki_scores (user_id, username, best_score, best_houses)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_houses)
    on conflict (user_id) do update
        set best_score = greatest(public.podarki_scores.best_score, excluded.best_score),
            best_houses = greatest(public.podarki_scores.best_houses, excluded.best_houses),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.podarki_scores.best_score or excluded.best_houses > public.podarki_scores.best_houses then now() else public.podarki_scores.updated_at end;
end;
$$;

revoke all on function public.podarki_submit(int, int) from public;
grant execute on function public.podarki_submit(int, int) to authenticated;
