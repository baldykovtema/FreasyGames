-- Ледокол на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.ledokol_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_saved int not null default 0 check (best_saved between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists ledokol_scores_score on public.ledokol_scores (best_score desc);
create index if not exists ledokol_scores_saved on public.ledokol_scores (best_saved desc);

alter table public.ledokol_scores enable row level security;

drop policy if exists "ledokol_scores_select_all" on public.ledokol_scores;
create policy "ledokol_scores_select_all"
    on public.ledokol_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Спасённые — сколько полярников забрано с льдин за один рейс.
create or replace function public.ledokol_submit(new_score int, new_saved int)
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
    if new_score < 0 or new_score > 10000000 or new_saved < 0 or new_saved > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.ledokol_scores (user_id, username, best_score, best_saved)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_saved)
    on conflict (user_id) do update
        set best_score = greatest(public.ledokol_scores.best_score, excluded.best_score),
            best_saved = greatest(public.ledokol_scores.best_saved, excluded.best_saved),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.ledokol_scores.best_score or excluded.best_saved > public.ledokol_scores.best_saved then now() else public.ledokol_scores.updated_at end;
end;
$$;

revoke all on function public.ledokol_submit(int, int) from public;
grant execute on function public.ledokol_submit(int, int) to authenticated;
