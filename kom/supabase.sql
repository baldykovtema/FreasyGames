-- Снежный ком на FreasyGames: таблицы лидеров по очкам за одну гору и по самому большому кому.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.
-- Размер — поперечник кома в сантиметрах.

create table if not exists public.kom_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    best_score int not null default 0 check (best_score between 0 and 5000000),
    best_size int not null default 0 check (best_size between 0 and 1000000),
    updated_at timestamptz not null default now()
);

create index if not exists kom_scores_score on public.kom_scores (best_score desc);
create index if not exists kom_scores_size on public.kom_scores (best_size desc);

alter table public.kom_scores enable row level security;

drop policy if exists "kom_scores_select_all" on public.kom_scores;
create policy "kom_scores_select_all"
    on public.kom_scores for select
    to anon, authenticated
    using (true);

-- Писать можно только через функцию.
create or replace function public.kom_submit(new_score int, new_size int)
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
    if new_score < 0 or new_score > 5000000 or new_size < 0 or new_size > 1000000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.kom_scores (user_id, username, best_score, best_size)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), new_score, new_size)
    on conflict (user_id) do update
        set best_score = greatest(public.kom_scores.best_score, excluded.best_score),
            best_size = greatest(public.kom_scores.best_size, excluded.best_size),
            username = excluded.username,
            updated_at = case when excluded.best_score > public.kom_scores.best_score
                                or excluded.best_size > public.kom_scores.best_size then now()
                              else public.kom_scores.updated_at end;
end;
$$;

revoke all on function public.kom_submit(int, int) from public;
grant execute on function public.kom_submit(int, int) to authenticated;
