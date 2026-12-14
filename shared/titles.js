'use strict';
// Титулы FreasyGames 2D и 3D: получаешь за дела на сайте, надеваешь в Настройках → Титулы.
// Подключает shared/session.js на каждой странице (каталоги, игры, настройки) — вручную ничего вставлять не надо.
//
// Что считается (на этом устройстве, отдельно для каждого аккаунта, localStorage «freasy-titles-<id>»):
// какие игры открывал, сколько минут игра была на экране, в какие дни заходил, сколько сообщений написал в чате.
// Полученные титулы и надетый титул хранятся в аккаунте (user_metadata.titles и user_metadata.title),
// поэтому видны на всех устройствах. При получении нового титула всплывает уведомление с кнопкой «Надеть».
//
// window.FreasyTitles: list(), has(id), earned(), equipped(), equip(id | ''), progress(id) → [сейчас, цель],
// name(id), on(fn) — fn вызывается при любом изменении. Событие 'freasy:titles' на window — то же самое.
// Чат сообщает об отправленном сообщении: window.dispatchEvent(new Event('freasy:chat-sent')).
// Проверка на localhost: ?titletest=1 — показать пример уведомления.
(() => {
  if (window.FreasyTitles) return;
  const S = window.FreasySession;
  if (!S) return;
  const SB_URL = 'https://ywqxrbmgmvpbeytxjkpi.supabase.co', SB_KEY = 'sb_publishable_igyJK68YpyJYo-0KNrVZPA_rm6_gIRg';
  const me = document.currentScript;
  const SETTINGS = new URL('../settings/#titles', me && me.src || location.href).href;
  let lang = 'en';
  try { lang = localStorage.getItem('freasy-lang') === 'ru' ? 'ru' : 'en'; } catch { /* нет хранилища */ }
  const L = (ru, en) => (lang === 'ru' ? ru : en);

  // ---------- где мы ----------
  const parts = location.pathname.split('/').filter(Boolean);
  const at3d = parts.indexOf('FreasyGames3D');
  const fgAt = parts.indexOf('FreasyGames');
  const folder = at3d >= 0 ? parts[at3d + 1] : parts[fgAt + 1] || (fgAt < 0 ? parts[0] : '');
  const catalog = !!(me && me.dataset.catalog !== undefined) || !folder || folder === 'settings' || /\.html?$/.test(folder);
  const gid = !catalog && folder && /^[a-z0-9-]{1,40}$/i.test(folder) ? (at3d >= 0 ? '3d-' + folder : folder).toLowerCase() : '';

  // ---------- список титулов ----------
  const nyOwned = () => {
    let n = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('freasy-ny27-') || k === 'freasy-ny27-cozy') continue;
        try { if (JSON.parse(localStorage.getItem(k) || '{}').owned === true) n++; } catch { /* битая запись */ }
      }
    } catch { /* нет хранилища */ }
    return n;
  };
  // зимние квесты, часть 2 (shared/winter.js): сколько игр пройдено на все 3 этапа
  const wDone = () => {
    let n = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !k.startsWith('freasy-w27-')) continue;
        try { if ((JSON.parse(localStorage.getItem(k) || '{}').stage || 0) >= 3) n++; } catch { /* битая запись */ }
      }
    } catch { /* нет хранилища */ }
    return n;
  };
  const ls = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const games = (st) => st.games.length;
  const games3d = (st) => st.games.filter((g) => g.startsWith('3d-')).length;
  const mins = (st) => Math.floor(st.secs / 60);
  const avatar = () => { const s = S.get(); return s && s.user.user_metadata && s.user.user_metadata.avatar ? 1 : 0; };

  // [id, значок, название ru, en, условие ru, en, (stats) => сейчас, цель]
  const RAW = [
    ['newbie', '🌱', 'Новичок', 'Newbie', 'Войти в аккаунт FreasyGames', 'Sign in to a FreasyGames account', () => 1, 1],
    ['explorer', '🧭', 'Исследователь', 'Explorer', 'Открыть 5 разных игр', 'Open 5 different games', games, 5],
    ['traveler', '🗺️', 'Путешественник', 'Traveler', 'Открыть 20 разных игр', 'Open 20 different games', games, 20],
    ['collector', '🏆', 'Коллекционер игр', 'Game Collector', 'Открыть 50 разных игр', 'Open 50 different games', games, 50],
    ['cube', '🧊', 'Объёмный', 'Three-Dimensional', 'Сыграть в игру FreasyGames 3D', 'Play a FreasyGames 3D game', games3d, 1],
    ['citizen3d', '🕶️', 'Житель 3D', '3D Citizen', 'Открыть 10 разных игр 3D', 'Open 10 different 3D games', games3d, 10],
    ['keen', '⏱️', 'Увлечённый', 'Hooked', 'Провести в играх 30 минут', 'Spend 30 minutes in games', mins, 30],
    ['marathon', '🔥', 'Марафонец', 'Marathoner', 'Провести в играх 3 часа', 'Spend 3 hours in games', mins, 180],
    ['legend', '👑', 'Легенда', 'Legend', 'Провести в играх 10 часов', 'Spend 10 hours in games', mins, 600],
    ['regular', '📅', 'Завсегдатай', 'Regular', 'Заходить на сайт 3 разных дня', 'Visit the site on 3 different days', (st) => st.days.length, 3],
    ['oldtimer', '🏛️', 'Старожил', 'Old-Timer', 'Заходить на сайт 7 разных дней', 'Visit the site on 7 different days', (st) => st.days.length, 7],
    ['owl', '🦉', 'Ночная сова', 'Night Owl', 'Поиграть с полуночи до 5 утра', 'Play between midnight and 5 am', (st) => st.owl, 1],
    ['early', '🐦', 'Ранняя пташка', 'Early Bird', 'Поиграть с 5 до 8 утра', 'Play between 5 and 8 am', (st) => st.early, 1],
    ['chatty', '💬', 'Болтун', 'Chatterbox', 'Написать 10 сообщений в чате', 'Send 10 chat messages', (st) => st.chat, 10],
    ['artist', '🎨', 'Художник', 'Artist', 'Поставить аватарку в настройках', 'Set an avatar in Settings', avatar, 1],
    ['designer', '🖌️', 'Дизайнер', 'Designer', 'Сменить тему сайта в настройках', 'Change the site theme in Settings', () => (ls('freasy-theme') ? 1 : 0), 1],
    ['polyglot', '🌐', 'Полиглот', 'Polyglot', 'Выбрать язык сайта в настройках', 'Choose the site language in Settings', () => (ls('freasy-lang') ? 1 : 0), 1],
    ['creator', '🛠️', 'Творец', 'Creator', 'Открыть FreasyCode Studio', 'Open FreasyCode Studio', (st) => (st.games.includes('studio') ? 1 : 0), 1],
    ['snowflake', '❄️', 'Снежинка', 'Snowflake', 'Получить новогоднюю награду в любой игре', 'Earn a New Year reward in any game', nyOwned, 1],
    ['santa', '🎅', 'Дед Мороз', 'Santa Claus', 'Пройти новогодний квест во всех 10 играх', 'Finish the New Year quest in all 10 games', nyOwned, 10],
    ['winterhero', '⛄', 'Зимний герой', 'Winter Hero', 'Пройти все 3 этапа зимнего квеста в любой игре', 'Finish all 3 stages of a winter quest in any game', wDone, 1],
    ['winterlord', '🌨️', 'Повелитель зимы', 'Lord of Winter', 'Пройти зимние квесты во всех 30 играх', 'Finish the winter quests in all 30 games', wDone, 30],
    ['hunter', '✨', 'Охотник за титулами', 'Title Hunter', 'Собрать 15 других титулов', 'Collect 15 other titles', () => [...earnedSet].filter((x) => x !== 'hunter').length, 15],
  ];
  const TITLES = RAW.map(([id, icon, ru, en, cru, cen, cur, goal]) => ({ id, icon, name: L(ru, en), cond: L(cru, cen), cur, goal }));
  const byId = new Map(TITLES.map((t) => [t.id, t]));

  // ---------- состояние ----------
  const uid = () => { const s = S.get(); return s && s.user.id || null; };
  const meta = () => { const s = S.get(); return (s && s.user.user_metadata) || {}; };
  const blank = () => ({ games: [], days: [], secs: 0, chat: 0, owl: 0, early: 0, earned: [], unseen: [] });
  let user = null, st = blank(), earnedSet = new Set();
  const key = () => 'freasy-titles-' + user;
  function load() {
    user = uid();
    st = blank();
    if (user) try { Object.assign(st, JSON.parse(localStorage.getItem(key()) || '{}')); } catch { /* пусто */ }
    const m = meta();
    earnedSet = new Set([...(st.earned || []), ...(Array.isArray(m.titles) ? m.titles : [])].filter((id) => byId.has(id)));
  }
  function save() { if (user) try { localStorage.setItem(key(), JSON.stringify({ ...st, earned: [...earnedSet] })); } catch { /* нет места */ } }
  const listeners = new Set();
  function changed() {
    listeners.forEach((fn) => { try { fn(); } catch { /* чужая ошибка */ } });
    window.dispatchEvent(new Event('freasy:titles'));
  }

  // ---------- проверка ----------
  function check(silent) {
    if (uid() !== user) load();
    if (!user) return;
    const fresh = [];
    for (let pass = 0; pass < 2; pass++) { // второй проход — для «Охотника», который зависит от остальных
      for (const t of TITLES) {
        if (earnedSet.has(t.id)) continue;
        if (Math.min(t.cur(st), t.goal) >= t.goal) { earnedSet.add(t.id); fresh.push(t); }
      }
    }
    if (!fresh.length) return;
    // уведомление ещё не показано — если страницу закроют раньше, оно всплывёт на следующей
    if (!silent) st.unseen = [...new Set([...(st.unseen || []), ...fresh.map((t) => t.id)])];
    save(); sync(); changed();
    if (!silent) fresh.forEach(notify);
  }

  // ---------- сохранение в аккаунт ----------
  let syncing = false, retryAt = 0;
  async function putUser(data) {
    const s = S.get();
    if (!s || (s.expires_at || 0) * 1000 < Date.now() + 5000) throw new Error('no session');
    const res = await fetch(SB_URL + '/auth/v1/user', {
      method: 'PUT', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + s.access_token, 'Content-Type': 'application/json' }, body: JSON.stringify({ data }),
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const u = await res.json();
    const cur = S.get();
    if (u && u.id && cur && cur.user.id === u.id) {
      try { localStorage.setItem('freasy-session', JSON.stringify({ ...cur, user: u })); } catch { /* нет места */ }
    }
  }
  async function sync() {
    if (syncing || !user || Date.now() < retryAt) return;
    const m = meta(), have = new Set(Array.isArray(m.titles) ? m.titles : []);
    if ([...earnedSet].every((id) => have.has(id))) return;
    syncing = true;
    try { await putUser({ titles: [...new Set([...have, ...earnedSet])] }); } catch { retryAt = Date.now() + 60000; /* попробуем через минуту */ }
    syncing = false;
  }

  function equipped() { const t = meta().title; return typeof t === 'string' && earnedSet.has(t) ? t : ''; }
  async function equip(id) {
    if (id && !earnedSet.has(id)) throw new Error(L('Этот титул ещё не получен', 'This title is not earned yet'));
    await sync();
    await putUser({ title: id || '' });
    changed();
  }

  // ---------- уведомление ----------
  const style = document.createElement('style');
  style.textContent = `
  .ft-toast { position: fixed; left: 50%; top: max(58px, calc(env(safe-area-inset-top) + 50px)); z-index: 100012; transform: translate(-50%, -20px) scale(.96); opacity: 0;
    display: flex; align-items: center; gap: 13px; width: max-content; max-width: min(430px, calc(100vw - 24px)); box-sizing: border-box; padding: 12px 12px 12px 14px;
    font: 600 13px Manrope, system-ui, -apple-system, sans-serif; color: #f8f7ff; text-align: left; border-radius: 18px; pointer-events: auto;
    background: linear-gradient(135deg, #2b2150f2, #1a1b30f2); border: 1px solid #ffd76a88; box-shadow: 0 18px 50px #000a, 0 0 0 4px #ffd76a1c;
    backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); transition: transform .35s cubic-bezier(.2,1.4,.4,1), opacity .25s; }
  .ft-toast.in { transform: translate(-50%, 0) scale(1); opacity: 1; }
  .ft-toast .ft-ic { flex: none; display: grid; place-items: center; width: 46px; height: 46px; border-radius: 14px; font-size: 26px; background: radial-gradient(circle at 35% 30%, #fff3c2, #ffcf4a 55%, #e79a1b); box-shadow: 0 6px 18px #ffb84a55; animation: ft-pop .6s .15s both; }
  .ft-toast .ft-tx { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .ft-toast .ft-k { font-size: 10.5px; font-weight: 800; letter-spacing: .09em; text-transform: uppercase; color: #ffd76a; }
  .ft-toast .ft-n { font-size: 16px; font-weight: 800; letter-spacing: -.02em; color: #fff; }
  .ft-toast .ft-c { font-size: 12px; color: #c9c5dd; line-height: 1.35; }
  .ft-toast .ft-b { display: flex; flex-direction: column; gap: 6px; flex: none; margin-left: 4px; }
  .ft-toast button { all: unset; box-sizing: border-box; cursor: pointer; text-align: center; font: 800 12px Manrope, system-ui, sans-serif; border-radius: 10px; padding: 8px 11px; white-space: nowrap; }
  .ft-toast .ft-wear { color: #241a05; background: linear-gradient(135deg, #ffe27a, #ffb84a); }
  .ft-toast .ft-wear:hover { filter: brightness(1.07); }
  .ft-toast .ft-x { color: #c9c5dd; background: #ffffff12; }
  .ft-toast .ft-x:hover { background: #ffffff22; }
  .ft-toast .ft-ok { color: #9ff0c0; font: 800 12px Manrope, system-ui, sans-serif; padding: 8px 4px; white-space: nowrap; }
  @keyframes ft-pop { 0% { transform: scale(.3) rotate(-20deg); } 60% { transform: scale(1.18) rotate(6deg); } 100% { transform: none; } }
  @media (max-width: 420px) { .ft-toast { gap: 10px; padding: 10px; } .ft-toast .ft-ic { width: 40px; height: 40px; font-size: 22px; } .ft-toast .ft-n { font-size: 15px; } }`;
  (document.head || document.documentElement).appendChild(style);

  const queue = [];
  let showing = false;
  function notify(t) { queue.push(t); if (!showing) next(); }
  function next() {
    const t = queue.shift();
    if (!t) { showing = false; return; }
    if (!document.body) { document.addEventListener('DOMContentLoaded', () => { queue.unshift(t); next(); }, { once: true }); return; }
    showing = true;
    if (st.unseen && st.unseen.includes(t.id)) { st.unseen = st.unseen.filter((x) => x !== t.id); save(); }
    const box = document.createElement('div');
    box.className = 'ft-toast'; box.setAttribute('role', 'status'); box.setAttribute('translate', 'no'); box.dataset.i18nSkip = '';
    box.innerHTML = `<div class="ft-ic"></div><div class="ft-tx"><span class="ft-k">${L('🏅 Новый титул!', '🏅 New title!')}</span><b class="ft-n"></b><span class="ft-c"></span></div>
      <div class="ft-b"><button type="button" class="ft-wear">${L('Надеть', 'Equip')}</button><button type="button" class="ft-x">${L('Все титулы', 'All titles')}</button></div>`;
    box.querySelector('.ft-ic').textContent = t.icon;
    box.querySelector('.ft-n').textContent = t.name;
    box.querySelector('.ft-c').textContent = t.cond;
    // нажатия по уведомлению не должны доходить до игры под ним
    for (const k of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click', 'keydown']) box.addEventListener(k, (e) => e.stopPropagation());
    let timer = 0;
    const close = () => { clearTimeout(timer); box.classList.remove('in'); setTimeout(() => { box.remove(); next(); }, 300); };
    const wait = (ms) => { clearTimeout(timer); timer = setTimeout(close, ms); };
    const wear = box.querySelector('.ft-wear');
    if (equipped() === t.id) wear.remove();
    wear.addEventListener('click', async () => {
      wear.textContent = '…';
      try { await equip(t.id); wear.replaceWith(Object.assign(document.createElement('span'), { className: 'ft-ok', textContent: L('✓ Надет', '✓ Equipped') })); }
      catch { wear.textContent = L('Ошибка', 'Error'); }
    });
    box.querySelector('.ft-x').addEventListener('click', () => { if (location.href.split('#')[0] === SETTINGS.split('#')[0]) { location.hash = 'titles'; close(); } else window.open(SETTINGS, catalog ? '_self' : '_blank'); });
    document.body.appendChild(box);
    try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(40); } catch { /* нет вибрации */ }
    requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add('in')));
    wait(6700); // уведомление всегда исчезает через 6.7 сек
  }

  // ---------- учёт действий ----------
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function visit() {
    if (!user) return;
    const d = today();
    if (!st.days.includes(d)) { st.days.push(d); if (st.days.length > 400) st.days.splice(0, st.days.length - 400); }
    if (gid) {
      if (!st.games.includes(gid)) st.games.push(gid);
      const h = new Date().getHours();
      if (h < 5) st.owl = 1; else if (h < 8) st.early = 1;
    }
    save();
  }
  let last = Date.now();
  function tick() {
    const now = Date.now();
    if (uid() !== user) { load(); visit(); }
    if (user && gid && document.visibilityState === 'visible') st.secs += Math.min(30, (now - last) / 1000);
    last = now;
    if (user && gid) { visit(); }
    check();
    if (user) sync();
  }
  window.addEventListener('freasy:chat-sent', () => { if (!user) return; st.chat++; save(); check(); });
  addEventListener('storage', (e) => {
    if (e.key === 'freasy-session') { load(); changed(); }
    else if (e.key && (e.key.startsWith('freasy-ny27-') || e.key.startsWith('freasy-w27-') || e.key === 'freasy-theme' || e.key === 'freasy-lang')) check();
  });
  window.addEventListener('freasy:winter', () => check());

  window.FreasyTitles = {
    list: () => TITLES.map(({ id, icon, name, cond, goal }) => ({ id, icon, name, cond, goal })),
    has: (id) => earnedSet.has(id),
    earned: () => [...earnedSet],
    equipped,
    equip,
    progress: (id) => { const t = byId.get(id); if (!t) return [0, 1]; return [earnedSet.has(id) ? t.goal : Math.min(t.cur(st), t.goal), t.goal]; },
    name: (id) => { const t = byId.get(id); return t ? t.icon + ' ' + t.name : ''; },
    on: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    check: () => check(),
  };

  load();
  visit();
  // старые достижения (до появления титулов) засчитываются при первой проверке и тоже показываются
  const start = () => {
    (st.unseen || []).forEach((id) => byId.has(id) && notify(byId.get(id)));
    check(); setInterval(tick, 10000); changed();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
  addEventListener('pagehide', () => { if (user && gid && document.visibilityState === 'visible') { st.secs += Math.min(30, (Date.now() - last) / 1000); last = Date.now(); save(); } });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') last = Date.now(); else if (user && gid) { st.secs += Math.min(30, (Date.now() - last) / 1000); last = Date.now(); save(); } });

  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && new URLSearchParams(location.search).get('titletest') === '1') {
    const demo = () => notify(TITLES[Math.floor(Math.random() * TITLES.length)]);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demo, { once: true }); else demo();
  }
})();
