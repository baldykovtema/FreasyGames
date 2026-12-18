-- Шахматы на FreasyGames: рейтинг Эло.
--  • elo — рейтинг в партиях по сети с людьми (считается на сервере, по одной записи на игрока в каждой партии);
--  • bot_elo — рейтинг в партиях против ботов (у ботов свой Эло от 400 до 2200, считает игра).
-- Оба начинаются с 1200 и пустые (null), пока игрок не сыграл первую партию такого вида.
-- Supabase-проект общий с PVZ, аккаунты тоже (ник@pvz-game.com). Скрипт можно запускать повторно.

create table if not exists public.shahmaty_scores (
    user_id uuid primary key references auth.users(id) on delete cascade,
    username text not null check (char_length(username) between 1 and 40),
    elo int check (elo between 100 and 4000),
    games int not null default 0 check (games >= 0),
    wins int not null default 0 check (wins >= 0),
    draws int not null default 0 check (draws >= 0),
    losses int not null default 0 check (losses >= 0),
    bot_elo int check (bot_elo between 100 and 4000),
    bot_games int not null default 0 check (bot_games >= 0),
    updated_at timestamptz not null default now()
);

create index if not exists shahmaty_scores_elo on public.shahmaty_scores (elo desc);
create index if not exists shahmaty_scores_bot_elo on public.shahmaty_scores (bot_elo desc);

alter table public.shahmaty_scores enable row level security;

drop policy if exists "shahmaty_scores_select_all" on public.shahmaty_scores;
create policy "shahmaty_scores_select_all"
    on public.shahmaty_scores for select
    to anon, authenticated
    using (true);

-- Каждая сетевая партия: по строке на каждого из двух игроков. Рейтинг соперника берётся тот,
-- что был у него до этой партии, поэтому неважно, кто из двоих отправит результат первым.
create table if not exists public.shahmaty_games (
    game_id text not null check (char_length(game_id) between 6 and 80),
    user_id uuid not null references auth.users(id) on delete cascade,
    opp_id uuid not null references auth.users(id) on delete cascade,
    score real not null check (score in (0, 0.5, 1)),
    elo_before int not null,
    elo_after int not null,
    played_at timestamptz not null default now(),
    primary key (game_id, user_id)
);
create index if not exists shahmaty_games_user on public.shahmaty_games (user_id, played_at desc);

alter table public.shahmaty_games enable row level security;
drop policy if exists "shahmaty_games_select_all" on public.shahmaty_games;
create policy "shahmaty_games_select_all"
    on public.shahmaty_games for select
    to anon, authenticated
    using (true);

-- Результат сетевой партии: 1 — победа, 0.5 — ничья, 0 — поражение. Возвращает новый рейтинг и изменение.
-- K = 40 в первых 30 партиях, потом 20. Повторная отправка той же партии ничего не меняет.
create or replace function public.shahmaty_rated(p_game text, p_opp uuid, p_score real)
returns json
language plpgsql
security definer
set search_path = ''
as $$
declare
    uid uuid := auth.uid();
    nick text := coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок');
    me public.shahmaty_scores%rowtype;
    done public.shahmaty_games%rowtype;
    my_before int;
    opp_before int;
    k int;
    expect float8;
    delta int;
    after int;
begin
    if uid is null then
        raise exception 'Нужно войти в аккаунт';
    end if;
    if p_opp is null or p_opp = uid or p_score not in (0, 0.5, 1) or p_game is null or char_length(p_game) not between 6 and 80 then
        raise exception 'Неверный результат';
    end if;
    if not exists (select 1 from auth.users where id = p_opp) then
        raise exception 'Нет такого соперника';
    end if;

    select * into done from public.shahmaty_games where game_id = p_game and user_id = uid;
    if found then
        return json_build_object('elo', done.elo_after, 'delta', done.elo_after - done.elo_before, 'repeat', true);
    end if;

    insert into public.shahmaty_scores (user_id, username) values (uid, nick) on conflict (user_id) do nothing;
    select * into me from public.shahmaty_scores where user_id = uid for update;
    my_before := coalesce(me.elo, 1200);

    select elo_before into opp_before from public.shahmaty_games where game_id = p_game and user_id = p_opp;
    if opp_before is null then
        select elo into opp_before from public.shahmaty_scores where user_id = p_opp;
    end if;
    opp_before := coalesce(opp_before, 1200);

    k := case when me.games < 30 then 40 else 20 end;
    expect := 1.0 / (1.0 + power(10.0, (opp_before - my_before) / 400.0));
    delta := round(k * (p_score - expect));
    after := greatest(100, least(4000, my_before + delta));

    insert into public.shahmaty_games (game_id, user_id, opp_id, score, elo_before, elo_after)
    values (p_game, uid, p_opp, p_score, my_before, after);

    update public.shahmaty_scores
        set elo = after,
            games = games + 1,
            wins = wins + (p_score = 1)::int,
            draws = draws + (p_score = 0.5)::int,
            losses = losses + (p_score = 0)::int,
            username = nick,
            updated_at = now()
        where user_id = uid;

    return json_build_object('elo', after, 'delta', after - my_before, 'opp_elo', opp_before);
end;
$$;

revoke all on function public.shahmaty_rated(text, uuid, real) from public;
grant execute on function public.shahmaty_rated(text, uuid, real) to authenticated;

-- Рейтинг против ботов считает игра; сервер принимает изменение не больше чем на 60 за партию.
create or replace function public.shahmaty_submit(new_bot_elo int, new_bot_games int)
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
    if new_bot_elo < 100 or new_bot_elo > 4000 or new_bot_games < 1 or new_bot_games > 1000000 then
        raise exception 'Неверный результат';
    end if;
    insert into public.shahmaty_scores (user_id, username, bot_elo, bot_games)
    values (uid, coalesce(auth.jwt() -> 'user_metadata' ->> 'username', 'Игрок'), greatest(1140, least(1260, new_bot_elo)), 1)
    on conflict (user_id) do update
        set bot_elo = case
                when public.shahmaty_scores.bot_elo is null then greatest(1140, least(1260, excluded.bot_elo))
                when new_bot_games <= public.shahmaty_scores.bot_games then public.shahmaty_scores.bot_elo
                else greatest(public.shahmaty_scores.bot_elo - 60, least(public.shahmaty_scores.bot_elo + 60, new_bot_elo)) end,
            bot_games = greatest(public.shahmaty_scores.bot_games, least(new_bot_games, public.shahmaty_scores.bot_games + 1)),
            username = excluded.username,
            updated_at = now();
end;
$$;

revoke all on function public.shahmaty_submit(int, int) from public;
grant execute on function public.shahmaty_submit(int, int) to authenticated;

-- Рейтинг игрока (для поиска соперника близкого уровня и для экрана игры).
create or replace function public.shahmaty_me()
returns json
language sql
security definer
set search_path = ''
as $$
    select coalesce((select json_build_object('elo', elo, 'games', games, 'wins', wins, 'draws', draws, 'losses', losses, 'bot_elo', bot_elo, 'bot_games', bot_games)
        from public.shahmaty_scores where user_id = auth.uid()), '{}'::json);
$$;
revoke all on function public.shahmaty_me() from public;
grant execute on function public.shahmaty_me() to authenticated;
