-- Канатка на FreasyGames: таблицы лидеров по очкам за одну игру и по довезённым пассажирам.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.kanatka_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_pax int not null default 0 check (best_pax between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists kanatka_scores_score on public.kanatka_scores (best_score desc);
create index if not exists kanatka_scores_pax on public.kanatka_scores (best_pax desc);

alter table public.kanatka_scores enable row level security;

drop policy if exists "kanatka_scores_select_all" on public.kanatka_scores;
create policy "kanatka_scores_select_all"
    on public.kanatka_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.kanatka_submit(new_score int, new_pax int)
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
    if new_score < 0 or new_score > 5000000 or new_pax < 0 or new_pax > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.kanatka_scores (user_id, username, best_score, best_pax)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_pax)
    on conflict (user_id) do update
        set best_score = greatest(public.kanatka_scores.best_score, excluded.best_score),
            best_pax = greatest(public.kanatka_scores.best_pax, excluded.best_pax),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.kanatka_scores.best_score
                                or excluded.best_pax > public.kanatka_scores.best_pax then now()
                              else public.kanatka_scores.updated_at end;
end;
$$;

revoke all on function public.kanatka_submit(int, int) from public;
grant execute on function public.kanatka_submit(int, int) to authenticated;
