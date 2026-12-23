-- Наряди ёлку на FreasyGames: таблицы лидеров по очкам и по игрушкам за одну игру. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.elka_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_toys int not null default 0 check (best_toys between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists elka_scores_score on public.elka_scores (best_score desc);
create index if not exists elka_scores_toys on public.elka_scores (best_toys desc);

alter table public.elka_scores enable row level security;

drop policy if exists "elka_scores_select_all" on public.elka_scores;
create policy "elka_scores_select_all"
    on public.elka_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.elka_submit(new_score int, new_toys int)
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
    if new_score < 0 or new_score > 5000000 or new_toys < 0 or new_toys > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.elka_scores (user_id, username, best_score, best_toys)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_toys)
    on conflict (user_id) do update
        set best_score = greatest(public.elka_scores.best_score, excluded.best_score),
            best_toys = greatest(public.elka_scores.best_toys, excluded.best_toys),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.elka_scores.best_score or excluded.best_toys > public.elka_scores.best_toys then now() else public.elka_scores.updated_at end;
end;
$$;

revoke all on function public.elka_submit(int, int) from public;
grant execute on function public.elka_submit(int, int) to authenticated;
