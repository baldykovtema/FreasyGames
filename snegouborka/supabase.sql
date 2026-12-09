-- Снегоуборка на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.snegouborka_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_cars int not null default 0 check (best_cars between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists snegouborka_scores_score on public.snegouborka_scores (best_score desc);
create index if not exists snegouborka_scores_cars on public.snegouborka_scores (best_cars desc);

alter table public.snegouborka_scores enable row level security;

drop policy if exists "snegouborka_scores_select_all" on public.snegouborka_scores;
create policy "snegouborka_scores_select_all"
    on public.snegouborka_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Машины — сколько машин проехало через город за одну смену.
create or replace function public.snegouborka_submit(new_score int, new_cars int)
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
    if new_score < 0 or new_score > 10000000 or new_cars < 0 or new_cars > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.snegouborka_scores (user_id, username, best_score, best_cars)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_cars)
    on conflict (user_id) do update
        set best_score = greatest(public.snegouborka_scores.best_score, excluded.best_score),
            best_cars = greatest(public.snegouborka_scores.best_cars, excluded.best_cars),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.snegouborka_scores.best_score or excluded.best_cars > public.snegouborka_scores.best_cars then now() else public.snegouborka_scores.updated_at end;
end;
$$;

revoke all on function public.snegouborka_submit(int, int) from public;
grant execute on function public.snegouborka_submit(int, int) to authenticated;
