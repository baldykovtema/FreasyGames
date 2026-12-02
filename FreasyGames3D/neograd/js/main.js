'use strict';
// Неоград: сохранение, меню, начало игры и онлайн-комнаты.
(function () {
  const N = window.N, G = window.G, P = G.player;
  const $ = (id) => document.getElementById(id);
  // Миры: у каждого мира своё сохранение «neograd-save-<id>» (в нём и название мира). Список миров собирается
  // из этих ключей, поэтому миры, созданные на разных устройствах, не теряются при облачной синхронизации
  // (shared/session.js). «neograd-world» — какой мир открыт последним.
  const PREFIX = 'neograd-save-', CUR = 'neograd-world';
  const START = { x: N.roadX(2) + N.ROAD / 2 + 4, z: N.roadX(2) + N.ROAD / 2 + 8 };
  const STARTS = {
    normal: { money: 500, weapons: { pistol: 36 }, cur: 'pistol' },
    rich: { money: 50000, weapons: { pistol: 72, rifle: 120 }, cur: 'rifle' },
    hard: { money: 0, weapons: {}, cur: 'fist' },
  };
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
    del: (k) => { try { localStorage.removeItem(k); } catch {} },
  };
  const parse = (v) => { try { const d = JSON.parse(v || 'null'); return d && d.v === 1 ? d : null; } catch { return null; } };
  // старое единственное сохранение становится первым миром
  // (на каждом устройстве — свой мир, чтобы прогресс с телефона и компьютера не затёр друг друга)
  const newId = () => 'w' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  { const old = parse(ls.get('neograd-save')); if (old) { const id = newId(); old.name = old.name || 'Мой Неоград'; old.created = old.created || Date.now(); old.at = old.at || Date.now(); ls.set(PREFIX + id, JSON.stringify(old)); ls.set(CUR, id); ls.del('neograd-save'); } }

  function worlds() {
    const list = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      const d = parse(ls.get(k));
      if (d) list.push({ id: k.slice(PREFIX.length), d });
    }
    return list.sort((a, b) => (b.d.at || b.d.created || 0) - (a.d.at || a.d.created || 0));
  }
  const curId = () => { const id = ls.get(CUR); return id && parse(ls.get(PREFIX + id)) ? id : (worlds()[0] || {}).id || null; };
  const load = (id = curId()) => id ? parse(ls.get(PREFIX + id)) : null;
  let world = null; // { id, name, created, start } — мир, в который сейчас играем

  G.save = function () {
    if (G.state !== 'play' || !world) return;
    const data = { v: 1, name: world.name, created: world.created, start: world.start, at: Date.now(), money: Math.floor(G.money), weapons: Object.fromEntries(Object.entries(G.weapons).filter(([k]) => k !== 'fist')), cur: G.cur, done: [...G.done], pkgs: [...G.foundPkgs], homes: [...G.homes], garage: G.garage, wardrobe: [...G.wardrobe], look: G.look, x: +(G.inside ? G.inside.door.x : P.x).toFixed(1), z: +(G.inside ? G.inside.door.z : P.z).toFixed(1), hp: Math.ceil(P.hp), armor: Math.ceil(P.armor) };
    ls.set(PREFIX + world.id, JSON.stringify(data));
  };
  addEventListener('pagehide', () => G.save());
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') { G.save(); if (!G.paused && !G.noAutoPause) G.openPause(); } });
  G.worldName = () => world ? world.name : '';

  let worldReady = false;
  // id — какой мир открыть (по умолчанию последний), newWorld — { name, start } для нового мира
  function start(room, id, newWorld) {
    G.unlockAudio();
    let d = null;
    if (newWorld) {
      id = newId();
      world = { id, name: newWorld.name, created: Date.now(), start: newWorld.start };
    } else {
      id = id || curId();
      d = id ? load(id) : null;
      if (!d) { id = newId(); world = { id, name: 'Мой Неоград', created: Date.now(), start: 'normal' }; }
      else world = { id, name: d.name || 'Мой Неоград', created: d.created || Date.now(), start: d.start || 'normal' };
    }
    ls.set(CUR, id);
    const st = STARTS[world.start] || STARTS.normal;
    G.money = d ? d.money : st.money; G.weapons = Object.assign({ fist: Infinity }, d ? d.weapons : st.weapons); G.cur = d && d.cur in G.weapons ? d.cur : (st.cur in G.weapons ? st.cur : 'fist');
    G.done = new Set(d ? d.done : []); G.foundPkgs = new Set(d ? d.pkgs : []);
    G.homes = new Set(d && d.homes ? d.homes : []); G.garage = d && d.garage ? d.garage : []; G.wardrobe = new Set(d && d.wardrobe ? d.wardrobe : []);
    G.look = Object.assign({ skin: '#f2c79b', shirt: '#2a2d3a', pants: '#1f2a40', hair: '#2a1d10', hat: null, glasses: false }, d && d.look ? d.look : {});
    G.applyLook(); G.leaveInside();
    P.x = d ? d.x : START.x; P.z = d ? d.z : START.z; P.y = 0; P.hp = d ? Math.max(30, d.hp) : 100; P.armor = d ? d.armor : 0; P.mode = 'foot'; P.veh = null; P.model.visible = true; P.model.rotation.x = 0;
    G.col.push(P, 0.5, 0);
    G.wanted = 0; G.dead = false;
    if (!worldReady) { G.buildVenues(); G.placeFixed(); G.placeWorldPickups(); worldReady = true; }
    for (const p of G.pickups.filter((q) => q.kind === 'pkg')) { G.scene.remove(p.model); p.taken = true; }
    G.pickups = G.pickups.filter((q) => !q.taken); G.placePkgs();
    G.refreshSpots();
    G.state = 'play'; $('hud').hidden = false; document.body.classList.add('playing'); G.applyTouch(); G.showScreen(null); G.uiDirty = true;
    G.cam.yaw = Math.PI * 0.75;
    if (room) G.netConnect(room); else if (G.online) G.netDisconnect();
    if (!d) setTimeout(() => G.big('Добро пожаловать в Неоград', `Мир «${world.name}» · жёлтый столб рядом — первое задание`), 400);
    G.save();
    G.lock();
  }
  $('playBtn').addEventListener('click', () => start());
  $('worldsBtn').addEventListener('click', () => { renderWorlds(); G.showScreen('worlds'); });
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const money = (n) => '$' + Math.floor(n || 0).toLocaleString('ru-RU');
  const START_NAME = { normal: 'обычное начало', rich: 'богач', hard: 'с нуля' };
  function renderWorlds() {
    const list = worlds(), cur = curId();
    $('worldList').innerHTML = list.length ? list.map(({ id, d }) => `<div class="item"><div><b>${esc(d.name || 'Мой Неоград')}</b>${id === cur ? ' <small style="display:inline;color:#ffd447">· последний</small>' : ''}<small>${money(d.money)} · заданий ${(d.done || []).length} из ${G.MISSIONS.length} · тайников ${(d.pkgs || []).length} · ${START_NAME[d.start] || START_NAME.normal}${d.at ? ' · ' + new Date(d.at).toLocaleDateString('ru-RU') : ''}</small></div>`
      + `<button type="button" data-play="${esc(id)}">Играть</button><button type="button" data-ren="${esc(id)}" title="Переименовать" style="background:#ffffff14">✎</button><button type="button" data-del="${esc(id)}" title="Удалить" style="background:#ffffff14">🗑</button></div>`).join('')
      : '<p>Миров пока нет — создай первый ниже.</p>';
    $('worldName').value = '';
    $('worldName').placeholder = 'Мир ' + (list.length + 1);
  }
  $('worldList').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.play) { start(null, b.dataset.play); return; }
    const id = b.dataset.ren || b.dataset.del, d = load(id); if (!d) return;
    if (b.dataset.ren) {
      const n = prompt('Новое название мира', d.name || ''); if (n === null) return;
      d.name = n.trim().slice(0, 24) || d.name; d.at = d.at || Date.now(); ls.set(PREFIX + id, JSON.stringify(d));
    } else {
      if (!confirm(`Удалить мир «${d.name || 'Мой Неоград'}»? Деньги, задания, квартиры и машины в нём пропадут на всех устройствах.`)) return;
      ls.del(PREFIX + id); if (ls.get(CUR) === id) ls.del(CUR);
    }
    renderWorlds(); refreshMenu();
  });
  $('worldCreate').addEventListener('click', () => {
    const name = $('worldName').value.trim().slice(0, 24) || $('worldName').placeholder;
    start(null, null, { name, start: $('worldStart').value in STARTS ? $('worldStart').value : 'normal' });
  });
  $('onlineBtn').addEventListener('click', () => { $('onlineNote').textContent = 'Твоё имя в сети: ' + G.myName() + (localStorage.getItem('freasy-session') ? '' : ' (войди в аккаунт FreasyGames, чтобы играть под своим ником)'); G.showScreen('online'); });
  $('roomGo').addEventListener('click', () => start(G.cleanRoom($('roomName').value)));
  $('quitBtn').addEventListener('click', () => {
    G.save(); if (G.online) G.netDisconnect(); if (P.veh) G.exitVehicle(true); G.leaveInside();
    G.cancelMission(); G.state = 'menu'; world = null; $('hud').hidden = true; document.body.classList.remove('playing', 'touch'); G.engine(false, 0); G.showScreen('menu'); refreshMenu();
  });
  function refreshMenu() {
    const d = load(), n = worlds().length;
    $('playBtn').textContent = d ? `Продолжить «${d.name || 'Мой Неоград'}» ↗ (${money(d.money)}, заданий ${d.done.length} из ${G.MISSIONS.length})` : 'Играть ↗';
    $('worldsBtn').textContent = n ? `🌍 Мои миры (${n})` : '🌍 Мои миры';
    $('syncNote').textContent = window.FreasySync ? '☁ Миры и прогресс синхронизируются со всеми твоими устройствами' : '';
  }
  refreshMenu();
  addEventListener('freasy-sync', () => { if (G.state !== 'play') { refreshMenu(); if (!$('worlds').hidden) renderWorlds(); } });
  // за меню видно город с высоты
  G.camera.position.set(300, 120, 500); G.camera.lookAt(450, 0, 380);
  if (new URLSearchParams(location.search).get('test') === '1') window.__ng = { G, N, start };
  G.showScreen('menu');
  requestAnimationFrame(G.frame);
})();
