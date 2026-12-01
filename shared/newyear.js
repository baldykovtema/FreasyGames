'use strict';
// Новогодняя обнова 2027 для топ-игр FreasyGames и FreasyGames 3D.
// Квест «Новогодний марафон»: провести в игре 10 минут. Время идёт, только пока вкладка открыта
// и игрок что-то делает (нажимал клавиши / мышь / экран за последние 45 секунд).
//   2 мин  — снегопад на экране,
//   5 мин  — гирлянда сверху,
//   10 мин — эксклюзивная награда этой игры (только до конца события; полученная остаётся навсегда).
//
// <script src="../shared/newyear.js"></script>            (3D-игры: ../../shared/newyear.js)
// const ny = FreasyNewYear({
//   game: 'memecat',                                 // ключ сохранения
//   reward: { icon: '🎅', ru: 'Шапка Деда Мороза', en: 'Santa Hat', ruDesc: '…', enDesc: '…' },
//   corner: 'bl',                                    // где кнопка квеста: tl | tr | bl | br
//   style: 'top:60px;left:10px',                     // необязательно: точное место кнопки
//   active: () => true,                              // необязательно: считать время только когда true
//   onChange: (equipped) => { … },                   // награда надета/снята (вызывается и при запуске)
//   onOwned: () => { … },                            // необязательно: награда получена (при выполнении и при каждом запуске, если уже есть)
//   manage: { ru: 'Надень в Арсенале', en: '…' },    // необязательно: вместо кнопки «Надеть» — подсказка, где надеть
// });
// ny.equipped — надета ли награда сейчас.
//
// Проверка на localhost: ?nytest=1 — время идёт в 60 раз быстрее (10 минут = 10 секунд), ?nytest=0 — выключить;
// ?nysec=590 — начать квест с 590-й секунды (?nysec=600 — сразу с наградой).
// Конец события (через 14 дней после выхода). После него квест и эффекты пропадают сами,
// а полученные награды остаются. Тот же срок показывает таймер на страницах каталога (shared/newyear-timer.js).
window.FREASY_NY_END = new Date('2026-12-14T18:00:00+01:00').getTime();
// Все игры с квестом. Супер-награда «Новогодний уют» (shared/newyear-cozy.js) — за квест во всех них.
window.FREASY_NY_GAMES = ['memecat', 'chelovechki', 'mines', 'pvz', 'trassa', '3d-neograd', '3d-kubomir', '3d-specotryad', '3d-hotel', '3d-liana'];
window.FreasyNYDone = () => window.FREASY_NY_GAMES.filter((g) => {
  try { return JSON.parse(localStorage.getItem('freasy-ny27-' + g) || '{}').owned === true; } catch { return false; }
}).length;
const FREASY_NY_BASE = (document.currentScript && document.currentScript.src || '').replace(/[^/]*$/, '');
window.FreasyNewYear = (opts) => {
  const END = window.FREASY_NY_END;
  const GOAL = 600, SNOW_AT = 120, GARLAND_AT = 300;
  const KEY = 'freasy-ny27-' + opts.game;
  const en = !(window.FreasyI18n && FreasyI18n.lang === 'ru');
  const T = (ru, eng) => (en ? eng : ru);
  const R = opts.reward;
  const rName = T(R.ru, R.en), rDesc = T(R.ruDesc || '', R.enDesc || '');

  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  let speed = 1;
  if (local) {
    try {
      const p = new URLSearchParams(location.search);
      if (p.has('nytest')) localStorage.setItem('freasy-nytest', p.get('nytest') === '0' ? '0' : '1');
      if (localStorage.getItem('freasy-nytest') === '1') speed = 60;
    } catch { /* хранилище недоступно */ }
  }

  const st = (() => {
    try { return Object.assign({ sec: 0, owned: false, eq: true, snow: true, garland: true }, JSON.parse(localStorage.getItem(KEY) || '{}')); }
    catch { return { sec: 0, owned: false, eq: true, snow: true, garland: true }; }
  })();
  if (local) { const q = new URLSearchParams(location.search).get('nysec'); if (q !== null) { st.sec = Math.max(0, Math.min(GOAL, +q || 0)); st.owned = st.sec >= GOAL; } }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* хранилище недоступно */ } };
  const live = () => Date.now() < END;

  // Если событие закончилось, а награду не получили — ничего не показываем.
  if (!live() && !st.owned) return { get equipped() { return false; } };

  const fmt = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  const css = document.createElement('style');
  css.textContent = `
  .ny-back button, button.ny-pill { all: unset; box-sizing: border-box; }
  .ny-back button[hidden] { display: none !important; }
  button.ny-pill { position: fixed; z-index: 9990; display: flex; align-items: center; gap: 7px; padding: 7px 12px 7px 9px; border: 1px solid #ffffff38;
    border-radius: 999px; background: linear-gradient(135deg, #b3122ee6, #0f6b3ae6); color: #fff; font: 800 13px/1 Manrope, system-ui, sans-serif;
    cursor: pointer; box-shadow: 0 6px 22px #0006; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  button.ny-pill:hover { filter: brightness(1.1); }
  .ny-pill .ny-ring { width: 18px; height: 18px; border-radius: 50%; background: conic-gradient(#ffe27a var(--p, 0%), #ffffff33 0); display: grid; place-items: center; font-size: 11px; }
  .ny-pill.ny-done { background: linear-gradient(135deg, #ffcf4a, #ff8a3d); color: #2b1600; }
  .ny-pill.tl { top: 12px; left: 12px; } .ny-pill.tr { top: 12px; right: 12px; } .ny-pill.bl { bottom: 12px; left: 12px; } .ny-pill.br { bottom: 12px; right: 12px; }
  .ny-pill.ny-pulse { animation: ny-pulse 1s ease 3; }
  @keyframes ny-pulse { 50% { transform: scale(1.15); } }
  .ny-back { position: fixed; inset: 0; z-index: 100010; display: grid; place-items: center; background: #05060ccc; padding: 16px; font-family: Manrope, system-ui, sans-serif; }
  .ny-back[hidden] { display: none; }
  .ny-box { width: min(420px, 100%); max-height: 100%; overflow: auto; background: linear-gradient(180deg, #1b2a4a, #141a2e); color: #f3f6ff; border: 1px solid #ffffff26;
    border-radius: 20px; padding: 22px 20px 18px; box-shadow: 0 25px 70px #000a; position: relative; }
  .ny-box h2 { margin: 0 0 4px; font-size: 21px; } .ny-box .ny-sub { margin: 0 0 16px; color: #b8c3e6; font-size: 13px; }
  .ny-bar { height: 12px; border-radius: 99px; background: #ffffff1c; overflow: hidden; margin: 4px 0 6px; }
  .ny-bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #ff4d6d, #ffe27a, #4cd98a); transition: width .4s; }
  .ny-time { display: flex; justify-content: space-between; font-size: 13px; color: #c9d3f2; margin-bottom: 14px; }
  .ny-step { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 12px; background: #ffffff0d; margin-bottom: 7px; font-size: 14px; }
  .ny-step b { margin-left: auto; font-size: 12px; color: #9fb0dd; white-space: nowrap; }
  .ny-step.ok { background: #2fbf7124; } .ny-step.ok b { color: #6ff0a6; }
  .ny-step .ny-ic { font-size: 20px; width: 26px; text-align: center; }
  .ny-reward { margin: 12px 0 6px; padding: 14px; border-radius: 14px; background: linear-gradient(135deg, #ffcf4a22, #ff4d6d22); border: 1px dashed #ffcf4a88; text-align: center; }
  .ny-reward .ny-big { font-size: 44px; line-height: 1.1; } .ny-reward h3 { margin: 6px 0 2px; font-size: 17px; } .ny-reward p { margin: 0; font-size: 13px; color: #d4dbf3; }
  .ny-tag { display: inline-block; margin-top: 8px; font-size: 11px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: #2b1600; background: #ffcf4a; border-radius: 6px; padding: 3px 7px; }
  .ny-locked .ny-big { filter: grayscale(1) brightness(.7); }
  .ny-super { margin: 12px 0 4px; border-radius: 14px; overflow: hidden; border: 1px solid #ffcf4a55; background: #1e0f16; }
  .ny-back .ny-super canvas { position: static; inset: auto; display: block; width: 100%; height: 200px; max-width: none; transform: none; }
  .ny-super div { padding: 10px 12px 12px; } .ny-super b { font-size: 14px; } .ny-super p { margin: 3px 0 8px; font-size: 12.5px; color: #e8d6c8; line-height: 1.4; }
  .ny-super .ny-sbar { height: 8px; border-radius: 99px; background: #ffffff1c; overflow: hidden; } .ny-super .ny-sbar i { display: block; height: 100%; background: linear-gradient(90deg, #ff8a3d, #ffcf4a); }
  .ny-super .ny-scnt { display: block; margin-top: 5px; font-size: 12px; font-weight: 800; color: #ffcf4a; }
  .ny-row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; }
  .ny-back button.ny-btn { text-align: center; flex: 1 1 120px; font: 800 14px Manrope, system-ui, sans-serif; border: 0; border-radius: 12px; padding: 12px; cursor: pointer; color: #1b1405; background: linear-gradient(135deg, #ffe27a, #ffb84a); }
  .ny-back button.ny-btn.ny-alt { color: #e7ecff; background: #ffffff17; border: 1px solid #ffffff26; }
  .ny-back button.ny-x { line-height: 1; padding: 2px 6px; position: absolute; top: 10px; right: 12px; background: none; border: 0; color: #c9d3f2; font-size: 22px; cursor: pointer; }
  .ny-toast { position: fixed; left: 50%; top: 18px; transform: translate(-50%, -140%); z-index: 100011; transition: transform .45s cubic-bezier(.2,1.4,.4,1);
    background: linear-gradient(135deg, #b3122e, #0f6b3a); color: #fff; font: 800 15px Manrope, system-ui, sans-serif; padding: 13px 18px; border-radius: 16px;
    box-shadow: 0 14px 40px #0008; text-align: center; max-width: calc(100% - 32px); pointer-events: none; }
  .ny-toast.on { transform: translate(-50%, 0); }
  .ny-snow, .ny-garland { position: fixed; pointer-events: none; z-index: 9985; }
  .ny-snow { inset: 0; width: 100%; height: 100%; }
  .ny-garland { left: 0; right: 0; top: 0; height: 20px; display: flex; justify-content: space-around; align-items: flex-start;
    background: radial-gradient(ellipse 60px 14px at 50% -6px, transparent 11px, #1f4d2c 12px, transparent 14px) 0 0 / 60px 20px repeat-x; }
  .ny-garland i { width: 8px; height: 11px; border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%; margin-top: 7px; animation: ny-blink 1.6s infinite; }
  @keyframes ny-blink { 50% { opacity: .35; filter: none; } }
  @media (max-width: 520px) { button.ny-pill { font-size: 12px; padding: 6px 10px 6px 8px; } }`;
  document.head.appendChild(css);

  // --- кнопка квеста ---
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'ny-pill' + (opts.style ? '' : ' ' + (opts.corner || 'bl'));
  pill.setAttribute('translate', 'no'); pill.dataset.i18nSkip = '';
  pill.tabIndex = -1;
  if (opts.style) pill.style.cssText += ';' + opts.style;   // своё место, например 'top:60px;left:10px'
  const stop = (e) => e.stopPropagation();
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown']) pill.addEventListener(ev, stop);

  // --- окно квеста ---
  const back = document.createElement('div');
  back.className = 'ny-back'; back.hidden = true;
  back.setAttribute('translate', 'no'); back.dataset.i18nSkip = '';
  const endText = T('Событие идёт до 14 декабря', 'Event runs until December 14');
  back.innerHTML = `<div class="ny-box" role="dialog" aria-modal="true">
    <button class="ny-x" type="button" aria-label="${T('Закрыть', 'Close')}">×</button>
    <h2>🎄 ${T('Новогодний квест', 'New Year Quest')}</h2>
    <p class="ny-sub">${T('Играй 10 минут и забери эксклюзивную награду.', 'Play for 10 minutes and get an exclusive reward.')} ${live() ? endText + '.' : T('Событие закончилось.', 'The event is over.')}</p>
    <div class="ny-bar"><i></i></div>
    <div class="ny-time"><span class="ny-cur"></span><span>10:00</span></div>
    <div class="ny-step" data-at="${SNOW_AT}"><span class="ny-ic">❄️</span>${T('Снегопад на экране', 'Snowfall on screen')}<b></b></div>
    <div class="ny-step" data-at="${GARLAND_AT}"><span class="ny-ic">💡</span>${T('Новогодняя гирлянда', 'Holiday garland')}<b></b></div>
    <div class="ny-step" data-at="${GOAL}"><span class="ny-ic">🎁</span>${T('Эксклюзивная награда', 'Exclusive reward')}<b></b></div>
    <div class="ny-reward"><div class="ny-big">${R.icon}</div><h3>${rName}</h3><p>${rDesc}</p><span class="ny-tag">${T('Эксклюзив 2027', 'Exclusive 2027')}</span></div>
    <div class="ny-super"><canvas></canvas><div><b>🏆 ${T('Супер-награда: «Новогодний уют»', 'Super reward: “Cozy New Year”')}</b>
      <p>${T('Пройди квест во всех 10 новогодних играх (2D и 3D) — и на главной странице FreasyGames появится вот такой анимированный фон.',
        'Complete the quest in all 10 New Year games (2D and 3D) to get this animated background on the FreasyGames home page.')}</p>
      <div class="ny-sbar"><i></i></div><span class="ny-scnt"></span></div></div>
    <p class="ny-man" hidden style="margin:10px 0 0;text-align:center;color:#ffe27a;font-size:13px;font-weight:700">${opts.manage ? T(opts.manage.ru, opts.manage.en) : ''}</p>
    <div class="ny-row">
      <button class="ny-btn ny-eq" type="button"></button>
      <button class="ny-btn ny-alt ny-snowb" type="button"></button>
      <button class="ny-btn ny-alt ny-garb" type="button"></button>
    </div>
    <div class="ny-row"><button class="ny-btn ny-alt ny-close" type="button">${T('Играть дальше', 'Keep playing')}</button></div>
  </div>`;
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown', 'keyup', 'wheel']) back.addEventListener(ev, stop);
  const $ = (s) => back.querySelector(s);

  const toast = document.createElement('div');
  toast.className = 'ny-toast'; toast.setAttribute('translate', 'no'); toast.dataset.i18nSkip = '';

  // --- снег ---
  let snowCv = null, snowRaf = 0, flakes = [];
  function snowOn(on) {
    if (on && !snowCv) {
      snowCv = document.createElement('canvas'); snowCv.className = 'ny-snow';
      document.body.appendChild(snowCv);
      const c = snowCv.getContext('2d');
      let last = performance.now();
      const fit = () => { const d = Math.min(2, devicePixelRatio || 1); snowCv.width = innerWidth * d; snowCv.height = innerHeight * d; c.setTransform(d, 0, 0, d, 0, 0); };
      fit(); addEventListener('resize', fit);
      const n = Math.round(Math.min(90, innerWidth * innerHeight / 14000));
      flakes = Array.from({ length: n }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 1 + Math.random() * 2.6, v: 18 + Math.random() * 40, w: Math.random() * 6.28 }));
      const loop = (t) => {
        const dt = Math.min(0.05, (t - last) / 1000); last = t;
        c.clearRect(0, 0, innerWidth, innerHeight);
        c.fillStyle = '#ffffffd0';
        c.beginPath();
        for (const f of flakes) {
          f.y += f.v * dt; f.w += dt * 1.3; f.x += Math.sin(f.w) * 14 * dt;
          if (f.y > innerHeight + 5) { f.y = -5; f.x = Math.random() * innerWidth; }
          c.moveTo(f.x + f.r, f.y); c.arc(f.x, f.y, f.r, 0, 6.283);
        }
        c.fill();
        snowRaf = requestAnimationFrame(loop);
      };
      snowRaf = requestAnimationFrame(loop);
    } else if (!on && snowCv) {
      cancelAnimationFrame(snowRaf); snowCv.remove(); snowCv = null;
    }
  }

  // --- гирлянда ---
  let gar = null;
  function garlandOn(on) {
    if (on && !gar) {
      gar = document.createElement('div'); gar.className = 'ny-garland';
      const colors = ['#ff4d6d', '#ffe27a', '#4cd98a', '#5ab8ff', '#c77dff'];
      const n = Math.max(8, Math.round(innerWidth / 46));
      for (let i = 0; i < n; i++) {
        const b = document.createElement('i'); const col = colors[i % colors.length];
        b.style.background = col; b.style.boxShadow = `0 0 8px ${col}`; b.style.animationDelay = (i % 3) * 0.53 + 's';
        gar.appendChild(b);
      }
      document.body.appendChild(gar);
    } else if (!on && gar) { gar.remove(); gar = null; }
  }

  function applyFx() {
    snowOn(st.snow && st.sec >= SNOW_AT);
    garlandOn(st.garland && st.sec >= GARLAND_AT);
  }

  let toastTimer = 0;
  function say(text) {
    toast.textContent = text; toast.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 4200);
  }

  function render() {
    const s = Math.min(GOAL, st.sec), pct = (s / GOAL) * 100;
    pill.classList.toggle('ny-done', st.owned);
    pill.innerHTML = st.owned ? `<span>${R.icon}</span>${en ? 'Reward' : 'Награда'}` : `<span class="ny-ring" style="--p:${pct}%">🎄</span>${fmt(s)} / 10:00`;
    pill.title = T('Новогодний квест', 'New Year Quest');
    $('.ny-bar i').style.width = pct + '%';
    $('.ny-cur').textContent = st.owned ? T('Квест выполнен!', 'Quest complete!') : T('В игре: ', 'Played: ') + fmt(s);
    back.querySelectorAll('.ny-step').forEach((el) => {
      const at = +el.dataset.at, ok = st.sec >= at;
      el.classList.toggle('ok', ok);
      el.querySelector('b').textContent = ok ? '✓ ' + T('получено', 'unlocked') : fmt(at);
    });
    $('.ny-reward').classList.toggle('ny-locked', !st.owned);
    const nd = window.FreasyNYDone(), nt = window.FREASY_NY_GAMES.length;
    $('.ny-sbar i').style.width = (nd / nt) * 100 + '%';
    $('.ny-scnt').textContent = nd >= nt ? '✓ ' + T('Получено! Смотри на главной странице', 'Unlocked! See the home page') : T('Пройдено игр: ', 'Games done: ') + nd + ' / ' + nt;
    const eq = $('.ny-eq');
    eq.hidden = !st.owned || !!opts.manage;
    $('.ny-man').hidden = !st.owned || !opts.manage;
    eq.textContent = st.eq ? T('Снять награду', 'Take off') : T('Надеть награду', 'Equip');
    $('.ny-snowb').hidden = st.sec < SNOW_AT;
    $('.ny-snowb').textContent = st.snow ? T('❄️ Убрать снег', '❄️ Snow off') : T('❄️ Включить снег', '❄️ Snow on');
    $('.ny-garb').hidden = st.sec < GARLAND_AT;
    $('.ny-garb').textContent = st.garland ? T('💡 Убрать гирлянду', '💡 Garland off') : T('💡 Гирлянда', '💡 Garland on');
  }

  const owned = () => { try { opts.onOwned && opts.onOwned(); } catch (e) { console.error(e); } };
  const changed = () => { try { opts.onChange && opts.onChange(!!(st.owned && st.eq)); } catch (e) { console.error(e); } };

  // живое превью фона-награды, пока окно открыто
  let cozyPrev = null, cozyLoad = null;
  const cozy = () => cozyLoad || (cozyLoad = new Promise((ok) => {
    if (window.FreasyCozy) return ok();
    const s = document.createElement('script'); s.src = FREASY_NY_BASE + 'newyear-cozy.js?v=1'; s.onload = ok; s.onerror = ok; document.head.appendChild(s);
  }));
  const open = () => {
    render(); back.hidden = false; if (document.pointerLockElement) document.exitPointerLock();
    cozy().then(() => { if (!back.hidden && !cozyPrev && window.FreasyCozy) cozyPrev = FreasyCozy.scene($('.ny-super canvas'), { maxDpr: 2 }); });
  };
  const close = () => { back.hidden = true; pill.blur(); if (cozyPrev) { cozyPrev.stop(); cozyPrev = null; } };
  pill.addEventListener('click', open);
  $('.ny-x').addEventListener('click', close);
  $('.ny-close').addEventListener('click', close);
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  $('.ny-eq').addEventListener('click', () => { st.eq = !st.eq; save(); render(); changed(); });
  $('.ny-snowb').addEventListener('click', () => { st.snow = !st.snow; save(); render(); applyFx(); });
  $('.ny-garb').addEventListener('click', () => { st.garland = !st.garland; save(); render(); applyFx(); });
  addEventListener('keydown', (e) => { if (!back.hidden && e.key === 'Escape') close(); });

  // --- счёт времени ---
  let lastInput = performance.now();
  const touch = () => { lastInput = performance.now(); };
  for (const ev of ['keydown', 'pointerdown', 'pointermove', 'mousemove', 'touchstart', 'wheel']) addEventListener(ev, touch, { passive: true, capture: true });

  let prev = performance.now(), saveAcc = 0;
  function tick() {
    const now = performance.now(), dt = Math.min(2, (now - prev) / 1000); prev = now;
    if (st.owned || !live()) return;
    const busy = document.visibilityState === 'visible' && back.hidden && now - lastInput < 45000;
    let ok = true;
    try { ok = opts.active ? !!opts.active() : true; } catch { ok = true; }
    if (!busy || !ok) return;
    const before = st.sec;
    st.sec = Math.min(GOAL, st.sec + dt * speed);
    if (before < SNOW_AT && st.sec >= SNOW_AT) { say('❄️ ' + T('Снегопад открыт! Ещё 3 минуты до гирлянды', 'Snowfall unlocked! 3 more minutes to the garland')); applyFx(); }
    if (before < GARLAND_AT && st.sec >= GARLAND_AT) { say('💡 ' + T('Гирлянда открыта! Ещё 5 минут до награды', 'Garland unlocked! 5 more minutes to the reward')); applyFx(); }
    if (st.sec >= GOAL) {
      st.owned = true; st.eq = true; save();
      say(`🎁 ${T('Квест выполнен! Эксклюзив', 'Quest complete! Exclusive')}: ${R.icon} ${rName}`);
      pill.classList.add('ny-pulse');
      owned(); changed();
      if (window.FreasyNYDone() >= window.FREASY_NY_GAMES.length) setTimeout(() => say('🏆 ' + T('Все 10 квестов пройдены! На главной FreasyGames тебя ждёт уютный новогодний фон', 'All 10 quests done! A cozy New Year background awaits on the FreasyGames home page')), 4600);
    }
    saveAcc += dt;
    if (saveAcc > 4 || st.owned) { saveAcc = 0; save(); }
    render();
  }

  function mount() {
    document.body.append(pill, back, toast);
    render(); applyFx(); if (st.owned) owned(); changed();
    setInterval(tick, 1000);
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { prev = performance.now(); if (document.visibilityState === 'hidden') save(); });
  }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);

  return { get equipped() { return !!(st.owned && st.eq); }, open };
};
