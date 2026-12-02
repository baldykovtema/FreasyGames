-- Снеговик на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.snegovik_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 20000),
    best_height int not null default 0 check (best_height between 0 and 2000),
    updated_at timestamptz not null default now()
);

create index if not exists snegovik_scores_score on public.snegovik_scores (best_score desc);
create index if not exists snegovik_scores_height on public.snegovik_scores (best_height desc);

alter table public.snegovik_scores enable row level security;

drop policy if exists "snegovik_scores_select_all" on public.snegovik_scores;
create policy "snegovik_scores_select_all"
    on public.snegovik_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Очки — это рост в сантиметрах × пропорции (до ×2) × находки (до ×1,6); упавший снеговик даёт очки, но не рост.
create or replace function public.snegovik_submit(new_score int, new_height int)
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
    if new_score < 0 or new_score > 20000 or new_height < 0 or new_height > 2000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.snegovik_scores (user_id, username, best_score, best_height)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_height)
    on conflict (user_id) do update
        set best_score = greatest(public.snegovik_scores.best_score, excluded.best_score),
            best_height = greatest(public.snegovik_scores.best_height, excluded.best_height),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.snegovik_scores.best_score or excluded.best_height > public.snegovik_scores.best_height then now() else public.snegovik_scores.updated_at end;
end;
$$;

revoke all on function public.snegovik_submit(int, int) from public;
grant execute on function public.snegovik_submit(int, int) to authenticated;
