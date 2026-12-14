'use strict';
// Новогоднее событие 2027 · Часть 2 «Зимние квесты» — 30 игр (15 в FreasyGames и 15 в FreasyGames 3D), 3 недели.
// Начинается сразу после первой части (shared/newyear.js) и идёт до FREASY_W_END.
// В каждой игре свой квест из 3 этапов, у каждого этапа своя награда:
//   этап 1 — «дождь» из значков этой игры на экране (type: 'rain'),
//   этап 2 — вспышка из значков игры при каждом нажатии (type: 'burst'),
//   этап 3 — эксклюзивный облик прямо в игре (type: 'skin', игра рисует его сама через onSkin).
// Этапы идут по очереди: засчитывается только текущий. Полученные награды остаются навсегда.
//
// <script src="../shared/winter.js?v=1"></script>        (3D-игры: ../../shared/winter.js?v=1)
// const wq = FreasyWinter({
//   game: 'brevno',                         // 2D — имя папки, 3D — '3d-<папка>'
//   corner: 'bl', style: 'top:60px;left:10px',
//   steps: [
//     { id: 'apples', goal: 15, ru: 'Сбей 15 яблок', en: 'Knock off 15 apples',
//       reward: { type: 'rain', icon: '🍎', fx: ['🍎', '🍏'], ru: 'Яблочный снегопад', en: 'Apple Snowfall' } },
//     { id: 'logs', goal: 5, mode: 'max', ru: 'Пройди 5 брёвен за забег', en: '…', reward: { type: 'burst', icon: '🔪', fx: ['🔪', '✨'], ru: '…', en: '…' } },
//     { id: 'boss', goal: 1, ru: '…', en: '…', reward: { type: 'skin', icon: '🗡️', ru: '…', en: '…', ruDesc: '…', enDesc: '…' } },
//   ],
//   onSkin: (on) => { … },                  // облик этапа 3 надет/снят (зовётся и при запуске)
// });
// wq.add('apples', 1)   — прибавить к счётчику этапа с этим id (если это текущий этап);
// wq.max('logs', n)     — «за один раз»: засчитать, если n больше лучшего результата;
// wq.skin               — надет ли облик этапа 3.
//
// Проверка на localhost: ?wtest=1 — событие считается начавшимся и идущим (?wtest=0 — выключить);
// ?wstage=2 — начать с 3-го этапа (0, 1, 2; 3 — всё уже получено).
window.FREASY_W_START = new Date('2026-12-14T18:00:00+01:00').getTime();
window.FREASY_W_END = new Date('2027-01-04T18:00:00+01:00').getTime();
window.FREASY_W_GAMES = [
  'brevno', 'chetyre', 'fonariki', 'gruzchik', 'kolby', 'liana', 'molniya', 'narezka', 'patrul', 'posadka', 'prygun', 'ritm', 'shpion', 'snegouborka', 'varezhki',
  '3d-fonariki', '3d-kerling', '3d-kirpichiki', '3d-kosynka', '3d-kroty', '3d-labirint', '3d-lunka', '3d-pamyat', '3d-perehod', '3d-pingvin', '3d-podarki',
  '3d-rcfcg', '3d-tankodrom', '3d-turbobol', '3d-upakovka',
];
window.FreasyWDone = () => window.FREASY_W_GAMES.filter((g) => {
  try { return (JSON.parse(localStorage.getItem('freasy-w27-' + g) || '{}').stage || 0) >= 3; } catch { return false; }
}).length;
window.FreasyWTest = () => {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return false;
  try {
    const p = new URLSearchParams(location.search);
    if (p.has('wtest')) localStorage.setItem('freasy-wtest', p.get('wtest') === '0' ? '0' : '1');
    return localStorage.getItem('freasy-wtest') === '1';
  } catch { return false; }
};
window.FreasyWLive = () => window.FreasyWTest() || (Date.now() >= window.FREASY_W_START && Date.now() < window.FREASY_W_END);

// Пока игра не создала квест (или события нет), wq.add / wq.max ничего не делают — их можно звать в любом месте кода.
window.wq = window.wq || { add() {}, max() {}, skin: false, stage: 0, open() {} };
window.wqSkin = false;
window.FreasyWinter = (opts) => {
  const KEY = 'freasy-w27-' + opts.game;
  let en = true;
  try { en = !(window.FreasyI18n ? FreasyI18n.lang === 'ru' : localStorage.getItem('freasy-lang') === 'ru'); } catch { /* нет хранилища */ }
  const T = (ru, eng) => (en ? eng : ru);
  const S = opts.steps;
  const live = window.FreasyWLive;
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  const st = (() => {
    const d = { stage: 0, p: 0, eq: [true, true, true] };
    try { return Object.assign(d, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return d; }
  })();
  if (local) { const q = new URLSearchParams(location.search).get('wstage'); if (q !== null) { st.stage = Math.max(0, Math.min(3, +q || 0)); st.p = 0; } }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* хранилище недоступно */ } };
  const got = (i) => st.stage > i;
  const dummy = { add() {}, max() {}, get skin() { return false; }, open() {} };
  // До начала события или после конца, если ничего не получено, — ничего не показываем.
  if (!live() && st.stage === 0) return dummy;
  const ended = () => !live() && !window.FreasyWTest();

  const css = document.createElement('style');
  css.textContent = `
  .wq-back button, button.wq-pill { all: unset; box-sizing: border-box; }
  .wq-back button[hidden], .wq-back [hidden] { display: none !important; }
  button.wq-pill { position: fixed; z-index: 9990; display: flex; align-items: center; gap: 7px; padding: 7px 12px 7px 9px; border: 1px solid #ffffff38;
    border-radius: 999px; background: linear-gradient(135deg, #1d5fae, #5b2bb0); color: #fff; font: 800 13px/1 Manrope, system-ui, sans-serif;
    cursor: pointer; box-shadow: 0 6px 22px #0006; user-select: none; -webkit-user-select: none; touch-action: manipulation; }
  button.wq-pill:hover { filter: brightness(1.12); }
  .wq-pill .wq-ring { width: 18px; height: 18px; border-radius: 50%; background: conic-gradient(#9fe6ff var(--p, 0%), #ffffff33 0); display: grid; place-items: center; font-size: 11px; }
  .wq-pill.wq-done { background: linear-gradient(135deg, #9fe6ff, #c9a8ff); color: #160c33; }
  .wq-pill.tl { top: 12px; left: 12px; } .wq-pill.tr { top: 12px; right: 12px; } .wq-pill.bl { bottom: 12px; left: 12px; } .wq-pill.br { bottom: 12px; right: 12px; }
  .wq-pill.wq-pulse { animation: wq-pulse 1s ease 3; }
  @keyframes wq-pulse { 50% { transform: scale(1.15); } }
  .wq-back { position: fixed; inset: 0; z-index: 100010; display: grid; place-items: center; background: #04071acc; padding: 16px; font-family: Manrope, system-ui, sans-serif; }
  .wq-back[hidden] { display: none; }
  .wq-box { width: min(440px, 100%); max-height: 100%; overflow: auto; background: linear-gradient(180deg, #172b5c, #120f2e); color: #f1f5ff; border: 1px solid #9fe6ff40;
    border-radius: 20px; padding: 22px 18px 18px; box-shadow: 0 25px 70px #000a; position: relative; }
  .wq-box h2 { margin: 0 0 4px; font-size: 20px; } .wq-box .wq-sub { margin: 0 0 14px; color: #b7c4ec; font-size: 13px; line-height: 1.4; }
  .wq-st { padding: 11px 12px; border-radius: 14px; background: #ffffff0d; margin-bottom: 8px; border: 1px solid transparent; }
  .wq-st.cur { border-color: #9fe6ff66; background: #9fe6ff12; } .wq-st.ok { background: #2fbf7120; } .wq-st.lock { opacity: .55; }
  .wq-st-h { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700; }
  .wq-st-h b { margin-left: auto; font-size: 12px; color: #9fb0dd; white-space: nowrap; } .wq-st.ok .wq-st-h b { color: #6ff0a6; }
  .wq-num { flex: 0 0 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; background: #ffffff1c; }
  .wq-st.ok .wq-num { background: #2fbf71; }
  .wq-bar { height: 8px; border-radius: 99px; background: #ffffff1c; overflow: hidden; margin: 8px 0 7px; }
  .wq-bar i { display: block; height: 100%; width: 0; background: linear-gradient(90deg, #5ab8ff, #9fe6ff, #c9a8ff); transition: width .4s; }
  .wq-rw { display: flex; align-items: center; gap: 10px; font-size: 12.5px; color: #d4dcf6; }
  .wq-rw .wq-ic { font-size: 26px; width: 34px; text-align: center; } .wq-st:not(.ok) .wq-ic { filter: grayscale(1) brightness(.75); }
  .wq-rw span { flex: 1; line-height: 1.35; } .wq-rw em { display: block; font-style: normal; color: #9fb0dd; font-size: 11.5px; }
  .wq-back button.wq-eq { flex: 0 0 auto; font: 800 12px Manrope, system-ui, sans-serif; border-radius: 10px; padding: 8px 10px; cursor: pointer; color: #160c33; background: linear-gradient(135deg, #9fe6ff, #c9a8ff); }
  .wq-back button.wq-eq.off { color: #e7ecff; background: #ffffff17; border: 1px solid #ffffff26; }
  .wq-sup { margin: 12px 0 4px; padding: 10px 12px; border-radius: 14px; background: #00000033; border: 1px dashed #c9a8ff88; font-size: 12.5px; line-height: 1.4; color: #dfe4fb; }
  .wq-sup b { color: #c9a8ff; } .wq-sbar { height: 7px; border-radius: 99px; background: #ffffff1c; overflow: hidden; margin-top: 6px; } .wq-sbar i { display: block; height: 100%; background: linear-gradient(90deg, #5ab8ff, #c9a8ff); }
  .wq-back button.wq-btn { display: block; width: 100%; text-align: center; margin-top: 12px; font: 800 14px Manrope, system-ui, sans-serif; border-radius: 12px; padding: 12px; cursor: pointer; color: #e7ecff; background: #ffffff17; border: 1px solid #ffffff26; }
  .wq-back button.wq-x { line-height: 1; padding: 2px 6px; position: absolute; top: 10px; right: 12px; color: #c9d3f2; font-size: 22px; cursor: pointer; }
  .wq-toast { position: fixed; left: 50%; top: 18px; transform: translate(-50%, -160%); z-index: 100011; transition: transform .45s cubic-bezier(.2,1.4,.4,1);
    background: linear-gradient(135deg, #1d5fae, #5b2bb0); color: #fff; font: 800 15px Manrope, system-ui, sans-serif; padding: 13px 18px; border-radius: 16px;
    box-shadow: 0 14px 40px #0008; text-align: center; max-width: calc(100% - 32px); pointer-events: none; }
  .wq-toast.on { transform: translate(-50%, 0); }
  .wq-fx { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 9985; }
  @media (max-width: 520px) { button.wq-pill { font-size: 12px; padding: 6px 10px 6px 8px; } }`;
  document.head.appendChild(css);

  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'wq-pill' + (opts.style ? '' : ' ' + (opts.corner || 'bl'));
  pill.setAttribute('translate', 'no'); pill.dataset.i18nSkip = '';
  pill.tabIndex = -1;
  if (opts.style) pill.style.cssText += ';' + opts.style;
  const stop = (e) => e.stopPropagation();
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'click', 'keydown']) pill.addEventListener(ev, stop);

  const nm = (o) => T(o.ru, o.en);
  const kind = (r) => ({ rain: T('Эффект на экране', 'Screen effect'), burst: T('Вспышка при нажатии', 'Tap effect'), skin: T('Эксклюзивный облик в игре', 'Exclusive in-game look') })[r.type];
  const back = document.createElement('div');
  back.className = 'wq-back'; back.hidden = true;
  back.setAttribute('translate', 'no'); back.dataset.i18nSkip = '';
  back.innerHTML = `<div class="wq-box" role="dialog" aria-modal="true">
    <button class="wq-x" type="button" aria-label="${T('Закрыть', 'Close')}">×</button>
    <h2>❄️ ${T('Зимний квест · Часть 2', 'Winter Quest · Part 2')}</h2>
    <p class="wq-sub"></p>
    ${S.map((s, i) => `<div class="wq-st" data-i="${i}">
      <div class="wq-st-h"><span class="wq-num">${i + 1}</span>${nm(s)}<b></b></div>
      <div class="wq-bar"><i></i></div>
      <div class="wq-rw"><span class="wq-ic">${s.reward.icon}</span><span>${nm(s.reward)}<em>${kind(s.reward)}${s.reward.ruDesc ? ' · ' + T(s.reward.ruDesc, s.reward.enDesc) : ''}</em></span>
        <button class="wq-eq" type="button" hidden></button></div>
    </div>`).join('')}
    <div class="wq-sup">🏆 <b>${T('Супер-награда', 'Super reward')}:</b> ${T('пройди все 3 этапа в любой игре — титул «Зимний герой»; во всех 30 играх события (15 в 2D и 15 в 3D) — титул «Повелитель зимы».',
      'finish all 3 stages in any game for the “Winter Hero” title; in all 30 event games (15 in 2D and 15 in 3D) for the “Lord of Winter” title.')}
      <div class="wq-sbar"><i></i></div><span class="wq-scnt"></span></div>
    <button class="wq-btn wq-close" type="button">${T('Играть дальше', 'Keep playing')}</button>
  </div>`;
  for (const ev of ['pointerdown', 'mousedown', 'touchstart', 'touchend', 'click', 'keydown', 'keyup', 'wheel']) back.addEventListener(ev, stop);
  const $ = (s) => back.querySelector(s);
  const toast = document.createElement('div');
  toast.className = 'wq-toast'; toast.setAttribute('translate', 'no'); toast.dataset.i18nSkip = '';
  let toastTimer = 0;
  const say = (text) => { toast.textContent = text; toast.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('on'), 4200); };

  // ---------- эффекты (дождь из значков и вспышки при нажатии) ----------
  const sprites = new Map();
  const sprite = (ch) => {
    if (sprites.has(ch)) return sprites.get(ch);
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'); x.font = '48px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(ch, 32, 36); sprites.set(ch, c); return c;
  };
  let cv = null, cx = null, raf = 0, drops = [], parts = [], last = 0;
  const rainR = S.find((s) => s.reward.type === 'rain'), burstR = S.find((s) => s.reward.type === 'burst');
  const rainOn = () => !!rainR && got(S.indexOf(rainR)) && st.eq[S.indexOf(rainR)];
  const burstOn = () => !!burstR && got(S.indexOf(burstR)) && st.eq[S.indexOf(burstR)];
  const fit = () => { if (!cv) return; const d = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * d; cv.height = innerHeight * d; cx.setTransform(d, 0, 0, d, 0, 0); };
  function ensure() {
    const need = rainOn() || burstOn();
    if (need && !cv) {
      cv = document.createElement('canvas'); cv.className = 'wq-fx'; document.body.appendChild(cv); cx = cv.getContext('2d');
      fit(); addEventListener('resize', fit); last = performance.now(); raf = requestAnimationFrame(loop);
    } else if (!need && cv) { cancelAnimationFrame(raf); cv.remove(); cv = null; parts = []; }
    if (rainOn() && !drops.length) {
      const n = Math.round(Math.max(10, Math.min(26, innerWidth * innerHeight / 40000)));
      drops = Array.from({ length: n }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, s: 14 + Math.random() * 12, v: 22 + Math.random() * 34, w: Math.random() * 6.28, r: Math.random() * 6.28, ch: rainR.reward.fx[Math.floor(Math.random() * rainR.reward.fx.length)] }));
    } else if (!rainOn()) drops = [];
  }
  function loop(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    cx.clearRect(0, 0, innerWidth, innerHeight);
    cx.globalAlpha = 0.75;
    for (const f of drops) {
      f.y += f.v * dt; f.w += dt * 1.2; f.x += Math.sin(f.w) * 16 * dt; f.r += dt * 0.6;
      if (f.y > innerHeight + 20) { f.y = -20; f.x = Math.random() * innerWidth; }
      cx.save(); cx.translate(f.x, f.y); cx.rotate(Math.sin(f.r) * 0.5); cx.drawImage(sprite(f.ch), -f.s / 2, -f.s / 2, f.s, f.s); cx.restore();
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
      p.vy += 380 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      cx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      cx.drawImage(sprite(p.ch), p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
    }
    cx.globalAlpha = 1;
    raf = requestAnimationFrame(loop);
  }
  function burst(x, y) {
    if (!burstOn() || !cv || parts.length > 80) return;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * 6.283, sp = 90 + Math.random() * 170;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, t: 0, life: 0.7 + Math.random() * 0.4, s: 14 + Math.random() * 10, ch: burstR.reward.fx[i % burstR.reward.fx.length] });
    }
  }
  addEventListener('pointerdown', (e) => { if (back.hidden) burst(e.clientX, e.clientY); }, { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (back.hidden && !e.repeat && burstOn() && Math.random() < 0.5) burst(innerWidth * (0.2 + Math.random() * 0.6), innerHeight * (0.3 + Math.random() * 0.4)); }, { capture: true, passive: true });

  // ---------- окно ----------
  const pct = () => (st.stage >= 3 ? 100 : Math.min(100, (st.p / S[st.stage].goal) * 100));
  function render() {
    const done = st.stage >= 3;
    pill.classList.toggle('wq-done', done);
    pill.innerHTML = done ? `<span>${S[2].reward.icon}</span>${T('Награды', 'Rewards')}`
      : ended() ? `<span>❄️</span>${T('Награды', 'Rewards')}`
        : `<span class="wq-ring" style="--p:${pct()}%">❄️</span>${st.stage + 1}/3 · ${Math.min(st.p, S[st.stage].goal)}/${S[st.stage].goal}`;
    pill.title = T('Зимний квест', 'Winter Quest');
    $('.wq-sub').textContent = ended() ? T('Событие закончилось. Полученные награды остаются навсегда.', 'The event is over. Rewards you earned stay forever.')
      : T('Пройди 3 этапа квеста этой игры — за каждый своя награда. Событие идёт до 4 января.', 'Finish the 3 stages of this game’s quest — each one has its own reward. The event runs until January 4.');
    back.querySelectorAll('.wq-st').forEach((el) => {
      const i = +el.dataset.i, ok = got(i), cur = i === st.stage;
      el.classList.toggle('ok', ok); el.classList.toggle('cur', cur && !ended()); el.classList.toggle('lock', i > st.stage);
      const g = S[i].goal, v = ok ? g : cur ? Math.min(st.p, g) : 0;
      el.querySelector('.wq-st-h b').textContent = ok ? '✓ ' + T('готово', 'done') : i > st.stage ? '🔒' : v + ' / ' + g;
      el.querySelector('.wq-bar i').style.width = (v / g) * 100 + '%';
      const b = el.querySelector('.wq-eq');
      b.hidden = !ok; b.classList.toggle('off', !st.eq[i]);
      b.textContent = st.eq[i] ? T('Включено', 'On') : T('Выключено', 'Off');
    });
    const nd = window.FreasyWDone(), nt = window.FREASY_W_GAMES.length;
    $('.wq-sbar i').style.width = (nd / nt) * 100 + '%';
    $('.wq-scnt').textContent = T('Пройдено игр: ', 'Games done: ') + nd + ' / ' + nt;
  }
  const skinChanged = () => { window.wqSkin = got(2) && st.eq[2]; try { opts.onSkin && opts.onSkin(window.wqSkin); } catch (e) { console.error(e); } };
  const open = () => { render(); back.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); try { opts.onOpen && opts.onOpen(); } catch { /* игра */ } };
  const close = () => { back.hidden = true; pill.blur(); };
  pill.addEventListener('click', open);
  $('.wq-x').addEventListener('click', close);
  $('.wq-close').addEventListener('click', close);
  back.addEventListener('click', (e) => { if (e.target === back) close(); });
  back.querySelectorAll('.wq-eq').forEach((b) => b.addEventListener('click', () => {
    const i = +b.closest('.wq-st').dataset.i; st.eq[i] = !st.eq[i]; save(); render(); ensure(); if (i === 2) skinChanged();
  }));
  addEventListener('keydown', (e) => { if (!back.hidden && e.key === 'Escape') close(); });

  // ---------- прогресс ----------
  function advance() {
    const s = S[st.stage];
    if (st.p < s.goal) return;
    const r = s.reward;
    st.eq[st.stage] = true; st.stage++; st.p = 0; save();
    say(`🎁 ${T('Этап', 'Stage')} ${st.stage}/3 ${T('пройден! Награда', 'complete! Reward')}: ${r.icon} ${nm(r)}`);
    pill.classList.remove('wq-pulse'); void pill.offsetWidth; pill.classList.add('wq-pulse');
    ensure(); if (st.stage === 3) skinChanged();
    if (st.stage < 3) setTimeout(() => say(`❄️ ${T('Новый этап', 'Next stage')}: ${nm(S[st.stage])}`), 4500);
    else {
      try { window.dispatchEvent(new Event('freasy:winter')); } catch { /* старый браузер */ }
      if (window.FreasyWDone() >= window.FREASY_W_GAMES.length) setTimeout(() => say('🌨️ ' + T('Все 30 игр пройдены! Титул «Повелитель зимы» твой', 'All 30 games done! The “Lord of Winter” title is yours')), 4600);
    }
    render();
  }
  let saveT = 0;
  const later = () => { clearTimeout(saveT); saveT = setTimeout(save, 800); };
  function bump(id, fn) {
    if (st.stage >= 3 || ended()) return;
    const s = S[st.stage];
    if (s.id !== id) return;
    const before = st.p;
    st.p = fn(st.p, s);
    if (st.p === before) return;
    if (st.p >= s.goal) advance();
    else { later(); render(); if (s.goal >= 4 && Math.floor(before / s.goal * 4) < Math.floor(st.p / s.goal * 4)) { pill.classList.remove('wq-pulse'); void pill.offsetWidth; pill.classList.add('wq-pulse'); } }
  }
  const api = {
    add(id, n = 1) { bump(id, (p) => p + n); },
    max(id, n) { bump(id, (p) => Math.max(p, Math.floor(n))); },
    get skin() { return got(2) && st.eq[2]; },
    get stage() { return st.stage; },
    open,
  };
  window.wq = api;

  function mount() {
    document.body.append(pill, back, toast);
    render(); ensure(); skinChanged();
    addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
    let seen = '1'; try { seen = sessionStorage.getItem('wq-hi-' + opts.game); } catch { /* нет */ }
    if (!ended() && st.stage < 3 && !seen) {
      try { sessionStorage.setItem('wq-hi-' + opts.game, '1'); } catch { /* нет */ }
      setTimeout(() => say(`❄️ ${T('Зимний квест', 'Winter Quest')}: ${nm(S[st.stage])}`), 1200);
    }
  }
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
  return api;
};
