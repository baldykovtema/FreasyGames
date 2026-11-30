-- Слалом на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.slalom_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_gates int not null default 0 check (best_gates between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists slalom_scores_score on public.slalom_scores (best_score desc);
create index if not exists slalom_scores_gates on public.slalom_scores (best_gates desc);

alter table public.slalom_scores enable row level security;

drop policy if exists "slalom_scores_select_all" on public.slalom_scores;
create policy "slalom_scores_select_all"
    on public.slalom_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Ворота дают от 10 очков, плюс метры спуска и снежинки.
create or replace function public.slalom_submit(new_score int, new_gates int)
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
    if new_score < 0 or new_score > 10000000 or new_gates < 0 or new_gates > 100000 or new_score < new_gates * 10 then
        raise exception 'Неверный результат';
    end if;
    insert into public.slalom_scores (user_id, username, best_score, best_gates)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_gates)
    on conflict (user_id) do update
        set best_score = greatest(public.slalom_scores.best_score, excluded.best_score),
            best_gates = greatest(public.slalom_scores.best_gates, excluded.best_gates),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.slalom_scores.best_score or excluded.best_gates > public.slalom_scores.best_gates then now() else public.slalom_scores.updated_at end;
end;
$$;

revoke all on function public.slalom_submit(int, int) from public;
grant execute on function public.slalom_submit(int, int) to authenticated;
