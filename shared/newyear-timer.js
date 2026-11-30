'use strict';
// Баннер новогоднего события на страницах каталога (2D и 3D) с живым таймером до конца события.
// <script src="shared/newyear.js?v=2"></script><script src="shared/newyear-timer.js?v=2" data-3d></script>
// После окончания события баннер не показывается.
(() => {
  const END = window.FREASY_NY_END;
  if (!END || Date.now() >= END) return;
  const is3d = document.currentScript && document.currentScript.hasAttribute('data-3d');
  const en = !(window.FreasyI18n && FreasyI18n.lang === 'ru');
  const T = (ru, eng) => (en ? eng : ru);
  const games = is3d
    ? [['neograd', 'Неоград'], ['kubomir', 'Кубомир'], ['specotryad', 'Спецотряд'], ['hotel', 'Отель «Полночь»'], ['liana', 'Лиана 3D']]
    : [['memecat', 'Мемный Кот: Прыг'], ['chelovechki', 'Кликер Человечков'], ['mines', 'Минное поле'], ['pvz', 'Растения против Зомби'], ['trassa', 'Трасса']];

  const nd = window.FreasyNYDone ? FreasyNYDone() : 0, nt = (window.FREASY_NY_GAMES || []).length || 10;
  const done = (k) => { try { return JSON.parse(localStorage.getItem('freasy-ny27-' + (is3d ? '3d-' : '') + k) || '{}').owned === true; } catch { return false; } };
  const css = document.createElement('style');
  css.textContent = `
  .nyb { margin: 0 auto 26px; position: relative; overflow: hidden; border-radius: 22px; padding: 18px 20px; color: #fff;
    background: linear-gradient(120deg, #9c1030, #1b4d8f 55%, #0f6b3a); border: 1px solid #ffffff30; box-shadow: 0 14px 40px #0006;
    display: flex; flex-wrap: wrap; align-items: center; gap: 14px 22px; font-family: Manrope, system-ui, sans-serif; }
  .nyb::before { content: '❄ ✦ ❄ ✦ ❄ ✦ ❄'; position: absolute; right: -10px; top: -6px; font-size: 40px; opacity: .08; letter-spacing: 8px; pointer-events: none; }
  .nyb-txt { flex: 1 1 260px; min-width: 0; }
  .nyb h2 { margin: 0 0 4px; font-size: 20px; line-height: 1.2; }
  .nyb p { margin: 0; font-size: 13.5px; color: #e9eeff; line-height: 1.45; }
  .nyb-games { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
  .nyb-games a { color: #fff; text-decoration: none; font-size: 12px; font-weight: 700; padding: 5px 10px; border-radius: 99px; background: #ffffff1f; border: 1px solid #ffffff30; }
  .nyb-games a:hover { background: #ffffff33; }
  .nyb-games a.ok { background: #2fbf7140; border-color: #6ff0a688; }
  .nyb-super { margin-top: 11px; padding: 9px 11px; border-radius: 12px; background: #00000033; border: 1px dashed #ffcf4a88; font-size: 12.5px; line-height: 1.4; }
  .nyb-super b { color: #ffe27a; }
  .nyb-sbar { height: 7px; border-radius: 99px; background: #ffffff22; overflow: hidden; margin-top: 6px; } .nyb-sbar i { display: block; height: 100%; background: linear-gradient(90deg, #ff8a3d, #ffcf4a); }
  .nyb-clock { flex: 0 0 auto; text-align: center; }
  .nyb-lbl { font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #ffe27a; margin-bottom: 6px; }
  .nyb-cells { display: flex; gap: 6px; }
  .nyb-cell { min-width: 54px; padding: 7px 4px 5px; border-radius: 12px; background: #00000040; border: 1px solid #ffffff26; }
  .nyb-cell b { display: block; font-size: 24px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
  .nyb-cell span { font-size: 10.5px; color: #cfd8f5; }
  @media (max-width: 520px) { .nyb { padding: 16px 14px; } .nyb-clock { width: 100%; } .nyb-cells { justify-content: center; } .nyb-cell { flex: 1; min-width: 0; } }`;
  document.head.appendChild(css);

  const box = document.createElement('section');
  box.className = 'nyb wrap';
  box.setAttribute('translate', 'no'); box.dataset.i18nSkip = '';
  box.setAttribute('aria-label', T('Новогоднее событие', 'New Year event'));
  box.innerHTML = `<div class="nyb-txt">
      <h2>🎄 ${T('Новогоднее событие', 'New Year event')}</h2>
      <p>${T('Поиграй 10 минут в любой из этих игр — получишь снегопад, гирлянду и эксклюзивную награду. Успей, пока событие не закончилось!',
        'Play any of these games for 10 minutes to unlock snowfall, a garland and an exclusive reward. Hurry before the event ends!')}</p>
      <div class="nyb-games">${games.map(([k, n]) => `<a href="${k}/" target="_blank" rel="noopener"${done(k) ? ' class="ok"' : ''}>${done(k) ? '✓ ' : ''}${n}</a>`).join('')}</div>
      <div class="nyb-super">🏆 <b>${T('Супер-награда', 'Super reward')}:</b> ${nd >= nt
        ? T('все 10 квестов пройдены — уютный новогодний фон уже твой!', 'all 10 quests done, the cozy New Year background is yours!')
        : T(`пройди квест во всех 10 играх 2D и 3D — получишь анимированный фон с камином, ёлкой, снеговиком и праздничным столом. Пройдено: ${nd} / ${nt}`,
            `complete the quest in all 10 games (2D and 3D) to get an animated background with a fireplace, a tree, a snowman and a festive table. Done: ${nd} / ${nt}`)}
        <div class="nyb-sbar"><i style="width:${(nd / nt) * 100}%"></i></div></div>
    </div>
    <div class="nyb-clock" role="timer" aria-live="off">
      <div class="nyb-lbl">${T('До конца события', 'Event ends in')}</div>
      <div class="nyb-cells">
        <div class="nyb-cell"><b data-u="d">0</b><span>${T('дн', 'days')}</span></div>
        <div class="nyb-cell"><b data-u="h">00</b><span>${T('ч', 'hrs')}</span></div>
        <div class="nyb-cell"><b data-u="m">00</b><span>${T('мин', 'min')}</span></div>
        <div class="nyb-cell"><b data-u="s">00</b><span>${T('сек', 'sec')}</span></div>
      </div>
    </div>`;
  if (en) { // английские названия игр берём из словаря, если он есть
    for (const a of box.querySelectorAll('.nyb-games a')) { const ok = a.textContent.startsWith('✓ '), n = a.textContent.replace('✓ ', ''); a.textContent = (ok ? '✓ ' : '') + ((window.FreasyI18n && FreasyI18n.t) ? FreasyI18n.t(n) : n); }
  }
  const cells = {}; for (const b of box.querySelectorAll('[data-u]')) cells[b.dataset.u] = b;
  const pad = (n) => String(n).padStart(2, '0');
  let timer;
  const tick = () => {
    const left = Math.max(0, Math.floor((END - Date.now()) / 1000));
    if (!left) { clearInterval(timer); box.remove(); return; }
    cells.d.textContent = Math.floor(left / 86400);
    cells.h.textContent = pad(Math.floor(left / 3600) % 24);
    cells.m.textContent = pad(Math.floor(left / 60) % 60);
    cells.s.textContent = pad(left % 60);
  };
  const mount = () => {
    const games = document.getElementById('games');
    if (!games) return;
    games.parentNode.insertBefore(box, games);
    tick(); timer = setInterval(tick, 1000);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
