-- Санки на FreasyGames: таблицы лидеров. Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.sanki_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 10000000),
    best_distance int not null default 0 check (best_distance between 0 and 1000000),
    updated_at timestamptz not null default now()
);

create index if not exists sanki_scores_score on public.sanki_scores (best_score desc);
create index if not exists sanki_scores_distance on public.sanki_scores (best_distance desc);

alter table public.sanki_scores enable row level security;

drop policy if exists "sanki_scores_select_all" on public.sanki_scores;
create policy "sanki_scores_select_all"
    on public.sanki_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию. За метр — метр очков, а сальто, снеговики и снежинки дают не больше 40 очков на метр.
create or replace function public.sanki_submit(new_score int, new_distance int)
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
    if new_score < 0 or new_score > 10000000 or new_distance < 0 or new_distance > 1000000 or new_score > (new_distance + 50) * 40 then
        raise exception 'Неверный результат';
    end if;
    insert into public.sanki_scores (user_id, username, best_score, best_distance)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_distance)
    on conflict (user_id) do update
        set best_score = greatest(public.sanki_scores.best_score, excluded.best_score),
            best_distance = greatest(public.sanki_scores.best_distance, excluded.best_distance),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.sanki_scores.best_score or excluded.best_distance > public.sanki_scores.best_distance then now() else public.sanki_scores.updated_at end;
end;
$$;

revoke all on function public.sanki_submit(int, int) from public;
grant execute on function public.sanki_submit(int, int) to authenticated;
