-- Самовар на FreasyGames: таблицы лидеров по очкам за одно чаепитие и по налитым чашкам.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.samovar_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_cups int not null default 0 check (best_cups between 0 and 100000),
    updated_at timestamptz not null default now()
);

create index if not exists samovar_scores_score on public.samovar_scores (best_score desc);
create index if not exists samovar_scores_cups on public.samovar_scores (best_cups desc);

alter table public.samovar_scores enable row level security;

drop policy if exists "samovar_scores_select_all" on public.samovar_scores;
create policy "samovar_scores_select_all"
    on public.samovar_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.samovar_submit(new_score int, new_cups int)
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
    if new_score < 0 or new_score > 5000000 or new_cups < 0 or new_cups > 100000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.samovar_scores (user_id, username, best_score, best_cups)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_cups)
    on conflict (user_id) do update
        set best_score = greatest(public.samovar_scores.best_score, excluded.best_score),
            best_cups = greatest(public.samovar_scores.best_cups, excluded.best_cups),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.samovar_scores.best_score
                                or excluded.best_cups > public.samovar_scores.best_cups then now()
                              else public.samovar_scores.updated_at end;
end;
$$;

revoke all on function public.samovar_submit(int, int) from public;
grant execute on function public.samovar_submit(int, int) to authenticated;
