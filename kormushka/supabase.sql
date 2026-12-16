-- Кормушка на FreasyGames: таблицы лидеров по очкам за одну игру и по накормленным птицам.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.kormushka_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_birds int not null default 0 check (best_birds between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists kormushka_scores_score on public.kormushka_scores (best_score desc);
create index if not exists kormushka_scores_cups on public.kormushka_scores (best_birds desc);

alter table public.kormushka_scores enable row level security;

drop policy if exists "kormushka_scores_select_all" on public.kormushka_scores;
create policy "kormushka_scores_select_all"
    on public.kormushka_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.kormushka_submit(new_score int, new_birds int)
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
    if new_score < 0 or new_score > 5000000 or new_birds < 0 or new_birds > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.kormushka_scores (user_id, username, best_score, best_birds)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_birds)
    on conflict (user_id) do update
        set best_score = greatest(public.kormushka_scores.best_score, excluded.best_score),
            best_birds = greatest(public.kormushka_scores.best_birds, excluded.best_birds),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.kormushka_scores.best_score
                                or excluded.best_birds > public.kormushka_scores.best_birds then now()
                              else public.kormushka_scores.updated_at end;
end;
$$;

revoke all on function public.kormushka_submit(int, int) from public;
grant execute on function public.kormushka_submit(int, int) to authenticated;
