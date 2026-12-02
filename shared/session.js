'use strict';
// Один вход на весь FreasyGames 2D и 3D.
// Подключается ПЕРВЫМ скриптом в <head> каждой страницы: <script src="../shared/session.js"></script>
// (на страницах каталогов — с атрибутом data-catalog).
//
// Игры и общие модули хранят вход под своими ключами («trassa-session», «catjump-session», «hotel-session»,
// вход ПВЗ «sb-…-auth-token» и т. д.). Этот скрипт незаметно для них направляет все такие ключи в один общий
// «freasy-session»: вошёл на сайте — вошёл везде, обновили токен в одной игре — его видят все остальные.
// Игры без входа не открываются: отправляем на страницу входа каталога и после входа возвращаем обратно.
(() => {
  const MASTER = 'freasy-session';
  const PVZ = 'sb-ywqxrbmgmvpbeytxjkpi-auth-token';
  const me = document.currentScript;
  const catalog = !!(me && me.dataset.catalog !== undefined);
  const proto = Storage.prototype, get = proto.getItem, set = proto.setItem, del = proto.removeItem;
  const shared = (k) => typeof k === 'string' && k !== MASTER && (k.endsWith('-session') || k === PVZ);
  let ls = null;
  try { ls = window.localStorage; } catch { /* хранилище недоступно */ }
  if (!ls) return;

  const parse = (v) => { try { return JSON.parse(v); } catch { return null; } };
  const valid = (s) => !!(s && s.refresh_token && s.user && s.user.id);

  // Перенос — один раз: самый свежий вход из любой игры становится общим, а старые ключи удаляются,
  // иначе после выхода старый вход «воскрес» бы при следующем открытии игры.
  if (get.call(ls, MASTER + '-migrated') !== '1') {
    let best = null;
    const look = (store) => {
      if (!store) return;
      for (let i = store.length - 1; i >= 0; i--) {
        const k = store.key(i);
        if (!shared(k)) continue;
        const s = parse(get.call(store, k));
        if (valid(s) && (!best || (s.expires_at || 0) > (best.expires_at || 0))) best = s;
        del.call(store, k);
      }
    };
    look(ls);
    try { look(window.sessionStorage); } catch { /* нет sessionStorage */ }
    if (best && !valid(parse(get.call(ls, MASTER)))) set.call(ls, MASTER, JSON.stringify(best));
    set.call(ls, MASTER + '-migrated', '1');
  }

  // Все ключи входа (в localStorage и sessionStorage) читают и пишут общий вход.
  // Остальные ключи localStorage — прогресс игр: их правки уходят в облако (облачные сохранения ниже).
  const cloud = { read: new Set(), touch: null, frozen: false };
  proto.getItem = function (k) {
    if (shared(k)) return get.call(ls, MASTER);
    if (this === ls) cloud.read.add(k);
    return get.call(this, k);
  };
  // выход (null) в любой игре — выход везде
  proto.setItem = function (k, v) {
    if (shared(k)) return set.call(ls, MASTER, String(v));
    if (this === ls && cloud.touch) { if (cloud.frozen && cloud.synced(k)) return; set.call(ls, k, v); cloud.touch(k); return; }
    return set.call(this, k, v);
  };
  proto.removeItem = function (k) {
    if (shared(k)) return del.call(ls, MASTER);
    if (this === ls && cloud.touch) { if (cloud.frozen && cloud.synced(k)) return; del.call(ls, k); cloud.touch(k); return; }
    return del.call(this, k);
  };

  window.FreasySession = {
    get: () => { const s = parse(get.call(ls, MASTER)); return valid(s) ? s : null; },
    username: () => { const s = window.FreasySession.get(); return s && s.user.user_metadata && s.user.user_metadata.username || null; },
    loginUrl: (next = location.pathname + location.search + location.hash) => new URL('../', location.href).pathname + '?login=1&next=' + encodeURIComponent(next),
  };

  // Игры — только с аккаунтом.
  if (!catalog && !window.FreasySession.get()) {
    document.documentElement.style.visibility = 'hidden';
    location.replace(window.FreasySession.loginUrl());
  }

  // Время в игре (таблица play_time, shared/playtime.sql): раз в минуту отправляем, сколько секунд
  // вкладка с игрой была видна. Только на настоящем сайте, чтобы проверка игр на localhost не засчитывалась.
  if (!catalog && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
    const parts = location.pathname.split('/').filter(Boolean);
    const at = parts.indexOf('FreasyGames3D');
    const folder = at >= 0 ? parts[at + 1] : parts[parts.indexOf('FreasyGames') + 1] || parts[0];
    const gid = folder && (at >= 0 ? '3d-' + folder : folder).toLowerCase();
    if (gid && /^[a-z0-9-]{1,40}$/.test(gid)) {
      let seen = 0, last = Date.now(), first = true;
      const count = () => { const now = Date.now(); if (document.visibilityState === 'visible') seen += (now - last) / 1000; last = now; };
      const send = () => {
        count();
        const s = window.FreasySession.get(), secs = Math.round(seen);
        if (!s || secs < 5 || (s.expires_at || 0) * 1000 < Date.now()) return;
        seen = 0;
        fetch('https://ywqxrbmgmvpbeytxjkpi.supabase.co/rest/v1/rpc/play_tick', {
          method: 'POST', keepalive: true,
          headers: { apikey: 'sb_publishable_igyJK68YpyJYo-0KNrVZPA_rm6_gIRg', Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ gid, secs: Math.min(secs, 90), new_session: first }),
        }).catch(() => {});
        first = false;
      };
      document.addEventListener('visibilitychange', count);
      setInterval(send, 60000);
      addEventListener('pagehide', send);
    }
  }

  // Облачные сохранения (таблица game_saves, shared/saves.sql): прогресс всех игр одинаковый на всех устройствах.
  // Каждый ключ localStorage игры — строка в облаке. Правка тут уходит в облако (не чаще раза в 12 секунд и при
  // уходе со страницы), а при открытии страницы и возвращении во вкладку забираем то, что поменялось на других
  // устройствах. Побеждает более свежая правка. Если игра уже прочитала ключ, а с другого устройства пришло новее,
  // страница перезагружается один раз, чтобы игра не затёрла новый прогресс старым.
  (() => {
    // на localhost можно подставить тестовый сервер (проверка синхронизации без настоящей базы)
    const SB = (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && get.call(ls, 'freasy-sync-test-url')) || 'https://ywqxrbmgmvpbeytxjkpi.supabase.co', PUB = 'sb_publishable_igyJK68YpyJYo-0KNrVZPA_rm6_gIRg';
    const META = 'freasy-sync-meta', MAXV = 300000;
    // не синхронизируем: вход, служебное, настройки устройства (управление, графика) и тестовые флаги
    cloud.synced = (k) => typeof k === 'string' && k.length <= 200 && !shared(k) && !k.startsWith(MASTER) && !k.startsWith('freasy-sync')
      && !k.startsWith('sb-') && !k.startsWith('supabase') && !/-settings$|-local$|rotate-off|test/i.test(k)
      && k !== 'neograd-save'; // старое сохранение Неограда — на каждом устройстве становится своим миром
    let meta = parse(get.call(ls, META));
    const uid = () => { const s = window.FreasySession.get(); return s ? s.user.id : null; };
    // Первый запуск (или другой аккаунт): то, что уже лежит на устройстве, получает «старое» время — любая
    // настоящая правка с другого устройства новее. Из двух старых сохранений побеждает то, что длиннее.
    if (!meta || !meta.t || meta.uid !== uid()) {
      meta = { uid: uid(), since: null, t: {}, d: {} };
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (cloud.synced(k)) { meta.t[k] = 1 + Math.min(String(get.call(ls, k) || '').length, 1e9); meta.d[k] = 1; }
      }
    }
    let metaTimer = 0;
    const saveMeta = (now) => {
      clearTimeout(metaTimer); metaTimer = 0;
      const w = () => { try { set.call(ls, META, JSON.stringify(meta)); } catch { /* места нет */ } };
      if (now) w(); else metaTimer = setTimeout(w, 800);
    };
    saveMeta();

    async function token(canWait) {
      let s = window.FreasySession.get();
      if (!s || s.user.id !== meta.uid) return null;
      if ((s.expires_at || 0) * 1000 > Date.now() + 30000) return s.access_token;
      if (!canWait) return null;
      try {
        const r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', headers: { apikey: PUB, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: s.refresh_token }),
        });
        s = window.FreasySession.get(); // вдруг другая вкладка уже обновила
        if (s && (s.expires_at || 0) * 1000 > Date.now() + 30000) return s.access_token;
        if (!r.ok) return null;
        const n = await r.json();
        if (!n || !n.access_token) return null;
        n.expires_at = n.expires_at || Math.floor(Date.now() / 1000) + (n.expires_in || 3600);
        set.call(ls, MASTER, JSON.stringify(n));
        return n.access_token;
      } catch { return null; }
    }
    const rpc = (fn, body, tok, keepalive) => fetch(SB + '/rest/v1/rpc/' + fn, {
      method: 'POST', keepalive: !!keepalive,
      headers: { apikey: PUB, Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });

    // правка с этого устройства
    let pushTimer = 0, lastPush = 0;
    const born = new Set();
    cloud.touch = (k) => {
      if (!cloud.synced(k)) return;
      // ключ создали и тут же удалили (проверки записи у библиотек) — в облако не нужен
      if (!(k in meta.t)) born.add(k);
      if (born.has(k) && get.call(ls, k) === null) { delete meta.t[k]; delete meta.d[k]; saveMeta(); return; }
      meta.t[k] = Math.max(Date.now(), (meta.t[k] || 0) + 1); meta.d[k] = 1; saveMeta();
      if (!pushTimer) pushTimer = setTimeout(() => push(), Math.max(1500, 12000 - (Date.now() - lastPush)));
    };

    let pushing = null;
    async function push(leaving) {
      clearTimeout(pushTimer); pushTimer = 0;
      if (pushing && !leaving) return pushing;
      const keys = Object.keys(meta.d);
      if (!keys.length) return;
      const tok = await token(!leaving);
      if (!tok) return;
      const items = [];
      let size = 0;
      for (const k of keys) {
        const v = get.call(ls, k);
        if (v !== null && v.length > MAXV) { delete meta.d[k]; continue; } // слишком большое — только на этом устройстве
        if (items.length >= 150 || (items.length && size + (v || '').length > (leaving ? 60000 : 2000000))) break;
        size += (v || '').length;
        items.push({ k, v, t: meta.t[k] || 1 });
      }
      saveMeta(true);
      if (!items.length) return;
      lastPush = Date.now();
      const run = (async () => {
        try {
          const r = await rpc('saves_put', { items }, tok, leaving);
          if (!r.ok) return;
          for (const it of items) if (meta.t[it.k] === it.t) delete meta.d[it.k]; // пока отправляли, могли поменять
          saveMeta(true);
          if (Object.keys(meta.d).length && !pushTimer) pushTimer = setTimeout(() => push(), 2000);
        } catch { /* нет сети — отправим позже */ }
      })();
      if (!leaving) { pushing = run; run.finally(() => { pushing = null; }); }
      return run;
    }

    let reloaded = false;
    // soft — фоновая проверка во время игры: то, что игра уже прочитала, не трогаем и не перезагружаем
    // (заберём при следующем открытии или возвращении во вкладку).
    async function pull(soft) {
      const tok = await token(true);
      if (!tok) return;
      let data;
      try { const r = await rpc('saves_get', { since: meta.since }, tok); if (!r.ok) return; data = await r.json(); } catch { return; }
      if (!data || !Array.isArray(data.items)) return;
      let stale = false, held = false, changed = false;
      for (const it of data.items) {
        if (!cloud.synced(it.k) || !(it.t > (meta.t[it.k] || 0))) continue;
        if (soft && !catalog && cloud.read.has(it.k)) { held = true; continue; }
        const cur = get.call(ls, it.k);
        if (cur === it.v) { meta.t[it.k] = it.t; delete meta.d[it.k]; continue; }
        try { if (it.v === null) del.call(ls, it.k); else set.call(ls, it.k, it.v); } catch { continue; }
        meta.t[it.k] = it.t; delete meta.d[it.k]; changed = true;
        if (cloud.read.has(it.k)) stale = true;
      }
      if (!held) meta.since = data.now || meta.since;
      saveMeta(true);
      // Игра уже прочитала старое — перезапускаем страницу (не чаще раза в 20 секунд, без петель).
      if (stale && !catalog && !reloaded) {
        let last = 0; try { last = +sessionStorage.getItem('freasy-sync-reload') || 0; } catch { /* нет */ }
        if (Date.now() - last > 20000) {
          reloaded = true; cloud.frozen = true;
          try { sessionStorage.setItem('freasy-sync-reload', String(Date.now())); } catch { /* нет */ }
          location.reload();
          return;
        }
      }
      if (changed) window.dispatchEvent(new Event('freasy-sync')); // страница может перерисовать то, что пришло
    }

    async function cycle(soft) { await pull(soft); if (!cloud.frozen) await push(); }
    const ready = uid() ? cycle() : Promise.resolve();
    let hiddenAt = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); if (!cloud.frozen) push(true); }
      else if (Date.now() - hiddenAt > 4000) cycle();
    });
    addEventListener('pagehide', () => { if (!cloud.frozen) { saveMeta(true); push(true); } });
    // другая вкладка этого же браузера: объединяем отметки, чтобы не отправлять одно и то же дважды
    addEventListener('storage', (e) => {
      if (e.key !== META || !e.newValue) return;
      const m = parse(e.newValue);
      if (!m || !m.t || m.uid !== meta.uid) return;
      for (const k in m.t) if (m.t[k] > (meta.t[k] || 0)) { meta.t[k] = m.t[k]; if (m.d[k]) meta.d[k] = 1; else delete meta.d[k]; }
      if (m.since && (!meta.since || m.since > meta.since)) meta.since = m.since;
    });
    setInterval(() => { if (document.visibilityState === 'visible') cycle(true); }, 90000);

    window.FreasySync = {
      ready, pull: () => cycle(), push: () => push(),
      pending: () => Object.keys(meta.d).length,
      synced: cloud.synced,
    };
  })();

  // Титулы (shared/titles.js): считают дела на сайте и показывают уведомление о новом титуле.
  if (me && me.src) {
    const t = document.createElement('script');
    t.src = me.src.replace(/session\.js.*$/, 'titles.js?v=2');
    if (catalog) t.dataset.catalog = '';
    (document.head || document.documentElement).appendChild(t);
  }
})();
