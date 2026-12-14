'use strict';
// Баннер «Зимние квесты · Часть 2» на страницах каталога (2D и 3D) с живым таймером до конца события.
// <script src="shared/winter.js?v=1"></script><script src="shared/winter-timer.js?v=1" data-3d></script>
// Появляется сам, когда кончилась первая часть (FREASY_W_START), и пропадает после FREASY_W_END.
(() => {
  const is3d = document.currentScript && document.currentScript.hasAttribute('data-3d');
  const games = is3d
    ? [['fonariki', 'Фонарики 3D'], ['kerling', 'Кёрлинг 3D'], ['kirpichiki', 'Кирпичики 3D'], ['kosynka', 'Косынка 3D'], ['kroty', 'Кроты 3D'], ['labirint', 'Лабиринт 3D'],
      ['lunka', 'Лунка 3D'], ['pamyat', 'Цветная память 3D'], ['perehod', 'Переход 3D'], ['pingvin', 'Пингвин 3D'], ['podarki', 'Подарки 3D'], ['rcfcg', 'RCFCG 3D'],
      ['tankodrom', 'Танкодром 3D'], ['turbobol', 'Турбобол'], ['upakovka', 'Упаковка 3D']]
    : [['brevno', 'Бревно'], ['chetyre', 'Четыре в ряд'], ['fonariki', 'Фонарики'], ['gruzchik', 'Грузчик'], ['kolby', 'Колбы'], ['liana', 'Лиана'], ['molniya', 'Молния'],
      ['narezka', 'Нарезка'], ['patrul', 'Звёздный патруль'], ['posadka', 'Посадка'], ['prygun', 'Прыгун'], ['ritm', 'Ритм'], ['shpion', 'Шпион на борту'],
      ['snegouborka', 'Снегоуборка'], ['varezhki', 'Варежки']];
  const en = () => { try { return !(window.FreasyI18n ? FreasyI18n.lang === 'ru' : localStorage.getItem('freasy-lang') === 'ru'); } catch { return true; } };
  const T = (ru, eng) => (en() ? eng : ru);
  const stage = (k) => { try { return JSON.parse(localStorage.getItem('freasy-w27-' + (is3d ? '3d-' : '') + k) || '{}').stage || 0; } catch { return 0; } };

  let box = null, timer = 0;
  const pad = (n) => String(n).padStart(2, '0');
  function build() {
    const nd = window.FreasyWDone ? FreasyWDone() : 0, nt = (window.FREASY_W_GAMES || []).length || 30;
    const css = document.createElement('style');
    css.textContent = `
    .wqb { margin: 0 auto 26px; position: relative; overflow: hidden; border-radius: 22px; padding: 18px 20px; color: #fff;
      background: linear-gradient(120deg, #123a7a, #3d1f8f 55%, #0b5b6b); border: 1px solid #9fe6ff40; box-shadow: 0 14px 40px #0006;
      display: flex; flex-wrap: wrap; align-items: center; gap: 14px 22px; font-family: Manrope, system-ui, sans-serif; }
    .wqb::before { content: '❄ ✧ ❄ ✧ ❄ ✧ ❄'; position: absolute; right: -10px; top: -6px; font-size: 40px; opacity: .08; letter-spacing: 8px; pointer-events: none; }
    .wqb-txt { flex: 1 1 280px; min-width: 0; }
    .wqb h2 { margin: 0 0 4px; font-size: 20px; line-height: 1.2; } .wqb h2 small { font-size: 12px; font-weight: 800; color: #160c33; background: #9fe6ff; border-radius: 6px; padding: 2px 6px; vertical-align: 3px; margin-left: 6px; }
    .wqb p { margin: 0; font-size: 13.5px; color: #e4ecff; line-height: 1.45; }
    .wqb-games { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 9px; }
    .wqb-games a { color: #fff; text-decoration: none; font-size: 12px; font-weight: 700; padding: 5px 10px; border-radius: 99px; background: #ffffff1f; border: 1px solid #ffffff30; display: inline-flex; gap: 6px; align-items: center; }
    .wqb-games a:hover { background: #ffffff33; } .wqb-games a.ok { background: #2fbf7140; border-color: #6ff0a688; }
    .wqb-games i { font-style: normal; font-size: 10px; letter-spacing: 1px; color: #9fe6ff; }
    .wqb-super { margin-top: 11px; padding: 9px 11px; border-radius: 12px; background: #00000033; border: 1px dashed #c9a8ff88; font-size: 12.5px; line-height: 1.4; }
    .wqb-super b { color: #c9a8ff; }
    .wqb-sbar { height: 7px; border-radius: 99px; background: #ffffff22; overflow: hidden; margin-top: 6px; } .wqb-sbar i { display: block; height: 100%; background: linear-gradient(90deg, #5ab8ff, #c9a8ff); }
    .wqb-clock { flex: 0 0 auto; text-align: center; }
    .wqb-lbl { font-size: 11px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: #9fe6ff; margin-bottom: 6px; }
    .wqb-cells { display: flex; gap: 6px; }
    .wqb-cell { min-width: 54px; padding: 7px 4px 5px; border-radius: 12px; background: #00000040; border: 1px solid #ffffff26; }
    .wqb-cell b { display: block; font-size: 24px; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; }
    .wqb-cell span { font-size: 10.5px; color: #cfd8f5; }
    @media (max-width: 520px) { .wqb { padding: 16px 14px; } .wqb-clock { width: 100%; } .wqb-cells { justify-content: center; } .wqb-cell { flex: 1; min-width: 0; } }`;
    document.head.appendChild(css);
    box = document.createElement('section');
    box.className = 'wqb wrap';
    box.setAttribute('translate', 'no'); box.dataset.i18nSkip = '';
    box.setAttribute('aria-label', T('Зимние квесты', 'Winter quests'));
    const name = (n) => (en() && window.FreasyI18n && FreasyI18n.t ? FreasyI18n.t(n) : n);
    box.innerHTML = `<div class="wqb-txt">
        <h2>❄️ ${T('Зимние квесты', 'Winter Quests')}<small>${T('Часть 2', 'Part 2')}</small></h2>
        <p>${T('В каждой из 30 игр (15 здесь и 15 в ' + (is3d ? 'FreasyGames 2D' : 'FreasyGames 3D') + ') — свой квест из 3 этапов. За каждый этап своя награда: эффект на экране, вспышки при нажатии и эксклюзивный облик прямо в игре.',
          'Each of 30 games (15 here and 15 in ' + (is3d ? 'FreasyGames 2D' : 'FreasyGames 3D') + ') has its own 3-stage quest. Every stage has its own reward: a screen effect, tap sparks and an exclusive in-game look.')}</p>
        <div class="wqb-games">${games.map(([k, n]) => { const s = stage(k); return `<a href="${k}/" target="_blank" rel="noopener"${s >= 3 ? ' class="ok"' : ''}>${s >= 3 ? '✓ ' : ''}${name(n)}<i>${'●'.repeat(s)}${'○'.repeat(3 - s)}</i></a>`; }).join('')}</div>
        <div class="wqb-super">🏆 <b>${T('Супер-награды', 'Super rewards')}:</b> ${T('все 3 этапа в любой игре — титул «Зимний герой» ⛄, во всех 30 играх — титул «Повелитель зимы» 🌨️.', 'all 3 stages in any game earns the “Winter Hero” ⛄ title, all 30 games the “Lord of Winter” 🌨️ title.')}
          ${T('Пройдено игр', 'Games done')}: ${nd} / ${nt}<div class="wqb-sbar"><i style="width:${(nd / nt) * 100}%"></i></div></div>
      </div>
      <div class="wqb-clock" role="timer" aria-live="off">
        <div class="wqb-lbl">${T('До конца события', 'Event ends in')}</div>
        <div class="wqb-cells">
          <div class="wqb-cell"><b data-u="d">0</b><span>${T('дн', 'days')}</span></div>
          <div class="wqb-cell"><b data-u="h">00</b><span>${T('ч', 'hrs')}</span></div>
          <div class="wqb-cell"><b data-u="m">00</b><span>${T('мин', 'min')}</span></div>
          <div class="wqb-cell"><b data-u="s">00</b><span>${T('сек', 'sec')}</span></div>
        </div>
      </div>`;
    const g = document.getElementById('games');
    if (g) g.parentNode.insertBefore(box, g);
  }
  function tick() {
    const live = window.FreasyWLive && FreasyWLive();
    if (!live) { if (box) { box.remove(); box = null; } if (Date.now() >= (window.FREASY_W_END || 0)) clearInterval(timer); return; }
    if (!box) { if (!document.getElementById('games')) return; build(); }
    const left = Math.max(0, Math.floor((window.FREASY_W_END - Date.now()) / 1000));
    const c = (u) => box.querySelector(`[data-u="${u}"]`);
    c('d').textContent = Math.floor(left / 86400);
    c('h').textContent = pad(Math.floor(left / 3600) % 24);
    c('m').textContent = pad(Math.floor(left / 60) % 60);
    c('s').textContent = pad(left % 60);
  }
  const start = () => { tick(); timer = setInterval(tick, 1000); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
