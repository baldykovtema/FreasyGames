-- Облачные сохранения FreasyGames 2D и 3D: прогресс всех игр синхронизируется между устройствами.
-- Пишет и читает shared/session.js: каждое значение localStorage игры — отдельная строка (ключ → значение).
-- Побеждает более свежая правка (t — время правки на устройстве, в миллисекундах). Скрипт можно запускать повторно.

create table if not exists public.game_saves (
    user_id uuid not null references auth.users(id) on delete cascade,
    k text not null check (char_length(k) between 1 and 200),
    v text,                                   -- null — ключ удалён
    t bigint not null default 0,              -- время правки на устройстве (мс)
    updated_at timestamptz not null default clock_timestamp(),
    primary key (user_id, k)
);

create index if not exists game_saves_user_updated on public.game_saves (user_id, updated_at);

alter table public.game_saves enable row level security;
-- Прямого доступа нет: только через функции ниже, и только к своим строкам.

-- Записать пачку правок: items = [{"k": "...", "v": "..." | null, "t": 123}, ...].
create or replace function public.saves_put(items jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    it jsonb;
begin
    if uid is null then return; end if;
    if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 200 then raise exception 'Слишком много'; end if;
    for it in select * from jsonb_array_elements(items) loop
        if coalesce(char_length(it->>'k'), 0) not between 1 and 200 then continue; end if;
        if char_length(coalesce(it->>'v', '')) > 300000 then continue; end if;
        insert into public.game_saves (user_id, k, v, t, updated_at)
        values (uid, it->>'k', it->>'v', coalesce((it->>'t')::bigint, 0), clock_timestamp())
        on conflict (user_id, k) do update
            set v = excluded.v, t = excluded.t, updated_at = clock_timestamp()
            where public.game_saves.t < excluded.t;
    end loop;
    -- не больше 3000 ключей и ~20 МБ на игрока
    if (select count(*) from public.game_saves where user_id = uid) > 3000
       or (select coalesce(sum(char_length(v)), 0) from public.game_saves where user_id = uid) > 20000000 then
        raise exception 'Облако сохранений заполнено';
    end if;
end;
$$;

-- Всё, что поменялось после since (время сервера). Возвращает и текущее время сервера для следующего раза.
create or replace function public.saves_get(since timestamptz default null)
returns jsonb
language sql
security definer
set search_path = ''
stable
as $$
    select jsonb_build_object(
        'now', now(),
        'items', coalesce((
            select jsonb_agg(jsonb_build_object('k', k, 'v', v, 't', t))
            from public.game_saves
            where user_id = auth.uid() and (since is null or updated_at > since - interval '5 seconds')
        ), '[]'::jsonb)
    );
$$;

revoke all on function public.saves_put(jsonb) from public;
revoke all on function public.saves_get(timestamptz) from public;
grant execute on function public.saves_put(jsonb) to authenticated;
grant execute on function public.saves_get(timestamptz) to authenticated;
