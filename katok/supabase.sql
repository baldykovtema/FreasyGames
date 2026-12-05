-- Каток на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.katok_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_loop int not null default 0 check (best_loop between 0 and 300),
    updated_at timestamptz not null default now()
);

create index if not exists katok_scores_score on public.katok_scores (best_score desc);
create index if not exists katok_scores_loop on public.katok_scores (best_loop desc);

alter table public.katok_scores enable row level security;

drop policy if exists "katok_scores_select_all" on public.katok_scores;
create policy "katok_scores_select_all"
    on public.katok_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. В одной петле не больше 300 снежинок (золотая считается за три).
create or replace function public.katok_submit(new_score int, new_loop int)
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
    if new_score < 0 or new_score > 10000000 or new_loop < 0 or new_loop > 300 then
        raise exception 'Неверный результат';
    end if;
    insert into public.katok_scores (user_id, username, best_score, best_loop)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_loop)
    on conflict (user_id) do update
        set best_score = greatest(public.katok_scores.best_score, excluded.best_score),
            best_loop = greatest(public.katok_scores.best_loop, excluded.best_loop),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.katok_scores.best_score or excluded.best_loop > public.katok_scores.best_loop then now() else public.katok_scores.updated_at end;
end;
$$;

revoke all on function public.katok_submit(int, int) from public;
grant execute on function public.katok_submit(int, int) to authenticated;
