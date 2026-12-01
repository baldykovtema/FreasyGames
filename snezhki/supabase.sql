-- Снежки на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.snezhki_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 1000000),
    best_hits int not null default 0 check (best_hits between 0 and 20000),
    updated_at timestamptz not null default now()
);

create index if not exists snezhki_scores_score on public.snezhki_scores (best_score desc);
create index if not exists snezhki_scores_hits on public.snezhki_scores (best_hits desc);

alter table public.snezhki_scores enable row level security;

drop policy if exists "snezhki_scores_select_all" on public.snezhki_scores;
create policy "snezhki_scores_select_all"
    on public.snezhki_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Попадание стоит от 10 до 60 очков, подарок — 50: очков не больше 60 за попадание плюс подарки.
create or replace function public.snezhki_submit(new_score int, new_hits int)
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
    if new_score < 0 or new_score > 1000000 or new_hits < 0 or new_hits > 20000 or new_score > new_hits * 60 + 5000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.snezhki_scores (user_id, username, best_score, best_hits)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_hits)
    on conflict (user_id) do update
        set best_score = greatest(public.snezhki_scores.best_score, excluded.best_score),
            best_hits = greatest(public.snezhki_scores.best_hits, excluded.best_hits),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.snezhki_scores.best_score or excluded.best_hits > public.snezhki_scores.best_hits then now() else public.snezhki_scores.updated_at end;
end;
$$;

revoke all on function public.snezhki_submit(int, int) from public;
grant execute on function public.snezhki_submit(int, int) to authenticated;
