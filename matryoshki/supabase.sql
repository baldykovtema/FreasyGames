-- Матрёшки на FreasyGames: таблицы лидеров по очкам и по собранным семьям за одну игру. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.matryoshki_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_families int not null default 0 check (best_families between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists matryoshki_scores_score on public.matryoshki_scores (best_score desc);
create index if not exists matryoshki_scores_families on public.matryoshki_scores (best_families desc);

alter table public.matryoshki_scores enable row level security;

drop policy if exists "matryoshki_scores_select_all" on public.matryoshki_scores;
create policy "matryoshki_scores_select_all"
    on public.matryoshki_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.matryoshki_submit(new_score int, new_families int)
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
    if new_score < 0 or new_score > 5000000 or new_families < 0 or new_families > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.matryoshki_scores (user_id, username, best_score, best_families)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_families)
    on conflict (user_id) do update
        set best_score = greatest(public.matryoshki_scores.best_score, excluded.best_score),
            best_families = greatest(public.matryoshki_scores.best_families, excluded.best_families),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.matryoshki_scores.best_score or excluded.best_families > public.matryoshki_scores.best_families then now() else public.matryoshki_scores.updated_at end;
end;
$$;

revoke all on function public.matryoshki_submit(int, int) from public;
grant execute on function public.matryoshki_submit(int, int) to authenticated;
