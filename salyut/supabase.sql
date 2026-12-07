-- Салют на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.salyut_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_chain int not null default 0 check (best_chain between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists salyut_scores_score on public.salyut_scores (best_score desc);
create index if not exists salyut_scores_chain on public.salyut_scores (best_chain desc);

alter table public.salyut_scores enable row level security;

drop policy if exists "salyut_scores_select_all" on public.salyut_scores;
create policy "salyut_scores_select_all"
    on public.salyut_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. Цепочка — сколько ракет взорвано одной искрой за залп.
create or replace function public.salyut_submit(new_score int, new_chain int)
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
    if new_score < 0 or new_score > 10000000 or new_chain < 0 or new_chain > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.salyut_scores (user_id, username, best_score, best_chain)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_chain)
    on conflict (user_id) do update
        set best_score = greatest(public.salyut_scores.best_score, excluded.best_score),
            best_chain = greatest(public.salyut_scores.best_chain, excluded.best_chain),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.salyut_scores.best_score or excluded.best_chain > public.salyut_scores.best_chain then now() else public.salyut_scores.updated_at end;
end;
$$;

revoke all on function public.salyut_submit(int, int) from public;
grant execute on function public.salyut_submit(int, int) to authenticated;
