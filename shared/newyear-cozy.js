'use strict';
// «Новогодний уют» — анимированный фон: камин с огнём, окно со снегопадом и снеговиком,
// ёлка с огоньками, гирлянда и праздничный стол с едой.
// Супер-награда новогоднего события: даётся за квест во всех 10 играх (shared/newyear.js) и остаётся навсегда.
//
// FreasyCozy.scene(canvas, { dim }) — нарисовать сцену в canvas (размер берётся из CSS). Возвращает { stop() }.
// <script src="shared/newyear-cozy.js?v=1" data-catalog></script> — на странице каталога: фон сам
// появляется, если все 10 квестов пройдены. Проверка на localhost: ?nycozy=1 (включить), ?nycozy=0 (выключить).
(() => {
  const SCRIPT = document.currentScript;

  const rng = (seed) => () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const TAU = Math.PI * 2;

  function scene(cv, o = {}) {
    const c = cv.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const bg = document.createElement('canvas'), ov = document.createElement('canvas');
    let W = 1, H = 1, D = 1, L = null, raf = 0, last = 0, alive = true;
    let snow = [], sparks = [], bubbles = [];

    // ---------- раскладка ----------
    function layout() {
      const tall = H > W * 1.2;                  // телефон: крупнее и ниже, чтобы не было пустой стены
      const u = Math.min(H / 900, W / (tall ? 540 : 700));
      const fy = H * (tall ? 0.74 : 0.7);
      const ww = 320 * u, wh = 270 * u;
      const win = { x: W / 2 - ww / 2, y: fy - 90 * u - wh - (tall ? 230 : 80) * u, w: ww, h: wh };
      const fire = { x: Math.max(W * 0.18, 150 * u), base: fy + 12 * u, w: 340 * u, h: 300 * u };
      const tree = { x: W - Math.max(W * 0.16, 140 * u), base: fy + 40 * u, h: 430 * u, w: 270 * u };
      const table = { x: W / 2, y: H - 165 * u, rx: (tall ? 250 : 300) * u, ry: 42 * u };
      return { tall, u, fy, win, fire, tree, table, gy: Math.max(18 * u, win.y - 85 * u), lights: [], garland: [], candles: [], flutes: [], steam: null, star: null, box: null, snowman: null };
    }

    // ---------- статичная часть (рисуется один раз на размер) ----------
    function rr(b, x, y, w, h, r) { b.beginPath(); b.roundRect ? b.roundRect(x, y, w, h, r) : b.rect(x, y, w, h); }
    function ell(b, x, y, rx, ry, fill) { b.beginPath(); b.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, TAU); if (fill) { b.fillStyle = fill; b.fill(); } }
    function lin(b, x0, y0, x1, y1, stops) { const g = b.createLinearGradient(x0, y0, x1, y1); stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); return g; }

    function drawWall(b) {
      const { u, fy } = L;
      b.fillStyle = lin(b, 0, 0, 0, fy, ['#1e0a12', '#3a1420', '#4a1b25']);
      b.fillRect(0, 0, W, fy);
      // обои: полосы и звёздочки
      for (let x = 0, i = 0; x < W; x += 46 * u, i++) {
        b.fillStyle = 'rgba(255,214,160,0.035)'; b.fillRect(x, 0, 23 * u, fy);
        for (let y = (i % 2) * 34 * u + 30 * u; y < fy - 100 * u; y += 68 * u) {
          const cx = x + 34.5 * u, s = 5 * u;
          b.fillStyle = 'rgba(255,214,160,0.07)';
          b.beginPath(); b.moveTo(cx, y - s); b.lineTo(cx + s * 0.35, y); b.lineTo(cx, y + s); b.lineTo(cx - s * 0.35, y); b.closePath(); b.fill();
        }
      }
      // деревянные панели снизу
      const py = fy - 95 * u;
      b.fillStyle = lin(b, 0, py, 0, fy, ['#4a2c18', '#2e1a0e']); b.fillRect(0, py, W, 95 * u);
      b.fillStyle = '#6b4326'; b.fillRect(0, py, W, 9 * u);
      b.fillStyle = 'rgba(255,220,170,0.18)'; b.fillRect(0, py, W, 2 * u);
      for (let x = 14 * u; x < W; x += 130 * u) {
        b.strokeStyle = 'rgba(0,0,0,0.35)'; b.lineWidth = 3 * u; b.strokeRect(x, py + 22 * u, 110 * u, 55 * u);
        b.strokeStyle = 'rgba(255,210,160,0.08)'; b.lineWidth = 1.5 * u; b.strokeRect(x + 3 * u, py + 25 * u, 110 * u, 55 * u);
      }
      // пол
      b.fillStyle = lin(b, 0, fy, 0, H, ['#55321a', '#3a2212', '#1c1009']); b.fillRect(0, fy, W, H - fy);
      b.fillStyle = '#2a170c'; b.fillRect(0, fy, W, 6 * u);
      const r = rng(7);
      for (let i = 1, y = fy; y < H; i++) {
        const y2 = fy + Math.pow(i, 1.45) * 9 * u;
        b.strokeStyle = 'rgba(0,0,0,0.28)'; b.lineWidth = 1.5 * u;
        b.beginPath(); b.moveTo(0, y2); b.lineTo(W, y2); b.stroke();
        const seg = (120 + i * 30) * u;
        for (let x = r() * seg; x < W; x += seg) { b.beginPath(); b.moveTo(x, y); b.lineTo(x, y2); b.stroke(); }
        y = y2;
      }
      // коврик у камина
      const F = L.fire;
      ell(b, F.x, fy + 78 * u, 240 * u, 44 * u, '#5e0f1c');
      ell(b, F.x, fy + 78 * u, 226 * u, 38 * u, '#8c1a2a');
      b.strokeStyle = '#d9a441'; b.lineWidth = 3 * u; ell(b, F.x, fy + 78 * u, 200 * u, 30 * u); b.stroke();
      b.setLineDash([6 * u, 8 * u]); ell(b, F.x, fy + 78 * u, 170 * u, 23 * u); b.stroke(); b.setLineDash([]);
    }

    function drawSnowman(b, x, y, u) {
      ell(b, x + 4 * u, y + 2 * u, 40 * u, 7 * u, 'rgba(40,60,110,0.35)');
      const ball = (cx, cy, r) => {
        const g = b.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#e3ebf7'); g.addColorStop(1, '#a9bcd8');
        b.fillStyle = g; b.beginPath(); b.arc(cx, cy, r, 0, TAU); b.fill();
      };
      ball(x, y - 30 * u, 34 * u); ball(x, y - 78 * u, 24 * u); ball(x, y - 113 * u, 17 * u);
      // руки-ветки (правая машет — рисуется в анимации)
      b.strokeStyle = '#5b3a1e'; b.lineWidth = 3 * u; b.lineCap = 'round';
      b.beginPath(); b.moveTo(x - 20 * u, y - 82 * u); b.lineTo(x - 50 * u, y - 100 * u); b.moveTo(x - 42 * u, y - 95 * u); b.lineTo(x - 48 * u, y - 108 * u); b.stroke();
      // пуговицы, глаза, рот
      b.fillStyle = '#1b1b22';
      for (const yy of [-88, -74, -40, -24]) { b.beginPath(); b.arc(x, y + yy * u, 2.6 * u, 0, TAU); b.fill(); }
      for (const xx of [-6, 6]) { b.beginPath(); b.arc(x + xx * u, y - 118 * u, 2.4 * u, 0, TAU); b.fill(); }
      for (let i = -2; i <= 2; i++) { b.beginPath(); b.arc(x + i * 3.6 * u, y - 106 * u + Math.abs(i) * -1.4 * u, 1.3 * u, 0, TAU); b.fill(); }
      // нос-морковка
      b.fillStyle = '#ff8a2a'; b.beginPath(); b.moveTo(x, y - 115 * u); b.lineTo(x + 20 * u, y - 111 * u); b.lineTo(x, y - 109 * u); b.closePath(); b.fill();
      // шарф
      b.fillStyle = '#d4243a'; rr(b, x - 21 * u, y - 99 * u, 42 * u, 8 * u, 4 * u); b.fill();
      b.save(); b.translate(x + 10 * u, y - 94 * u); b.rotate(0.25); rr(b, 0, 0, 9 * u, 26 * u, 3 * u); b.fill();
      b.fillStyle = '#ffffff'; b.fillRect(0, 8 * u, 9 * u, 3 * u); b.fillRect(0, 16 * u, 9 * u, 3 * u); b.restore();
      // шляпа-цилиндр
      b.fillStyle = '#1a1a22'; rr(b, x - 19 * u, y - 132 * u, 38 * u, 5 * u, 2 * u); b.fill();
      rr(b, x - 12 * u, y - 156 * u, 24 * u, 25 * u, 3 * u); b.fill();
      b.fillStyle = '#c0182c'; b.fillRect(x - 12 * u, y - 138 * u, 24 * u, 5 * u);
      L.snowman = { x: x + 20 * u, y: y - 82 * u, u };
    }

    function drawWindow(b) {
      const { u, win: G } = L, r = rng(11);
      // небо
      b.fillStyle = lin(b, 0, G.y, 0, G.y + G.h, ['#060f2a', '#132a58', '#2c4c82']); b.fillRect(G.x, G.y, G.w, G.h);
      b.save(); b.beginPath(); b.rect(G.x, G.y, G.w, G.h); b.clip();
      for (let i = 0; i < 40; i++) { b.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; b.fillRect(G.x + r() * G.w, G.y + r() * G.h * 0.55, 1.6 * u, 1.6 * u); }
      const mx = G.x + G.w * 0.8, my = G.y + G.h * 0.2;
      const mg = b.createRadialGradient(mx, my, 0, mx, my, 70 * u); mg.addColorStop(0, 'rgba(255,246,210,0.45)'); mg.addColorStop(1, 'rgba(255,246,210,0)');
      b.fillStyle = mg; b.fillRect(mx - 70 * u, my - 70 * u, 140 * u, 140 * u);
      b.fillStyle = '#fff6d8'; b.beginPath(); b.arc(mx, my, 20 * u, 0, TAU); b.fill();
      b.fillStyle = 'rgba(200,190,150,0.35)'; b.beginPath(); b.arc(mx - 6 * u, my - 4 * u, 4 * u, 0, TAU); b.arc(mx + 7 * u, my + 6 * u, 3 * u, 0, TAU); b.fill();
      // дальние холмы, ели и домик
      const hy = G.y + G.h * 0.66;
      b.fillStyle = '#9fb3d4'; b.beginPath(); b.moveTo(G.x, G.y + G.h);
      for (let x = 0; x <= G.w; x += 8 * u) b.lineTo(G.x + x, hy + Math.sin(x / (40 * u)) * 9 * u);
      b.lineTo(G.x + G.w, G.y + G.h); b.fill();
      for (let i = 0; i < 9; i++) {
        const tx = G.x + (0.05 + i * 0.115) * G.w, th = (22 + r() * 22) * u, ty = hy + Math.sin((tx - G.x) / (40 * u)) * 9 * u + 4 * u;
        b.fillStyle = '#132948'; b.beginPath(); b.moveTo(tx, ty - th); b.lineTo(tx + th * 0.32, ty); b.lineTo(tx - th * 0.32, ty); b.fill();
        b.fillStyle = 'rgba(230,240,255,0.55)'; b.beginPath(); b.moveTo(tx, ty - th); b.lineTo(tx + th * 0.1, ty - th * 0.7); b.lineTo(tx - th * 0.1, ty - th * 0.7); b.fill();
      }
      const hx = G.x + G.w * 0.66, hb = hy + 14 * u;
      b.fillStyle = '#3a2a3a'; b.fillRect(hx, hb - 26 * u, 40 * u, 26 * u);
      b.fillStyle = '#f2f6ff'; b.beginPath(); b.moveTo(hx - 6 * u, hb - 24 * u); b.lineTo(hx + 20 * u, hb - 44 * u); b.lineTo(hx + 46 * u, hb - 24 * u); b.fill();
      b.fillStyle = '#ffc861'; b.fillRect(hx + 7 * u, hb - 18 * u, 9 * u, 9 * u); b.fillRect(hx + 24 * u, hb - 18 * u, 9 * u, 9 * u);
      // ближний сугроб
      b.fillStyle = lin(b, 0, G.y + G.h * 0.78, 0, G.y + G.h, ['#f4f8ff', '#cddbee']);
      b.beginPath(); b.moveTo(G.x, G.y + G.h);
      for (let x = 0; x <= G.w; x += 8 * u) b.lineTo(G.x + x, G.y + G.h * 0.8 + Math.sin(x / (55 * u) + 1) * 8 * u);
      b.lineTo(G.x + G.w, G.y + G.h); b.fill();
      drawSnowman(b, G.x + G.w * (L.tall ? 0.42 : 0.3), G.y + G.h * 0.93, u * 0.95);
      b.restore();
      // рама и подоконник
      const fw = 14 * u;
      b.strokeStyle = '#6b4325'; b.lineWidth = fw; b.strokeRect(G.x - fw / 2, G.y - fw / 2, G.w + fw, G.h + fw);
      b.strokeStyle = 'rgba(255,220,170,0.2)'; b.lineWidth = 2 * u; b.strokeRect(G.x - fw, G.y - fw, G.w + fw * 2, G.h + fw * 2);
      b.fillStyle = lin(b, 0, G.y + G.h, 0, G.y + G.h + 20 * u, ['#8a5a33', '#5a371d']);
      rr(b, G.x - 34 * u, G.y + G.h + 4 * u, G.w + 68 * u, 18 * u, 3 * u); b.fill();
      // занавески
      const rodY = G.y - 40 * u;
      for (const side of [-1, 1]) {
        const ex = side < 0 ? G.x - fw : G.x + G.w + fw, out = ex + side * 72 * u, tie = G.y + G.h * 0.58, bot = G.y + G.h + 70 * u;
        b.fillStyle = lin(b, out, 0, ex, 0, ['#0a3320', '#1f7a4c', '#0f4a2e', '#1a6b42']);
        b.beginPath(); b.moveTo(out, rodY); b.lineTo(ex + side * -6 * u, rodY);
        b.quadraticCurveTo(ex - side * 4 * u, tie - 60 * u, ex + side * 30 * u, tie);
        b.quadraticCurveTo(ex + side * 10 * u, bot - 40 * u, ex + side * 4 * u, bot);
        b.lineTo(out + side * 12 * u, bot); b.quadraticCurveTo(out, tie + 40 * u, out, rodY); b.fill();
        b.strokeStyle = 'rgba(0,0,0,0.25)'; b.lineWidth = 2 * u;
        for (let k = 1; k <= 3; k++) { const fx = out + (ex - out) * k / 4.5; b.beginPath(); b.moveTo(fx, rodY + 6 * u); b.quadraticCurveTo(fx + side * 8 * u, tie, fx + side * (4 + k * 3) * u, bot - 6 * u); b.stroke(); }
        b.fillStyle = '#e0b04a'; rr(b, ex + side * 22 * u - 12 * u, tie - 6 * u, 24 * u, 9 * u, 4 * u); b.fill();
      }
      b.fillStyle = lin(b, 0, rodY - 4 * u, 0, rodY + 4 * u, ['#ffe08a', '#a6741f']);
      rr(b, G.x - 100 * u, rodY - 4 * u, G.w + 200 * u, 8 * u, 4 * u); b.fill();
      for (const ex of [G.x - 104 * u, G.x + G.w + 104 * u]) { b.fillStyle = '#e8b84a'; b.beginPath(); b.arc(ex, rodY, 9 * u, 0, TAU); b.fill(); }
    }

    function drawGarlandWire(b) {
      const { u, gy } = L, r = rng(5), cols = ['#ff4d6d', '#ffe27a', '#4cd98a', '#5ab8ff', '#c77dff'];
      const span = 170 * u, sag = 34 * u;
      b.strokeStyle = '#173a22'; b.lineWidth = 2.5 * u;
      for (let x = -span / 2; x < W + span; x += span) {
        b.beginPath(); b.moveTo(x, gy); b.quadraticCurveTo(x + span / 2, gy + sag * 2, x + span, gy); b.stroke();
        for (let k = 1; k < 7; k++) {
          const tt = k / 7, bx = x + span * tt, by = gy + sag * 4 * tt * (1 - tt);
          L.garland.push({ x: bx, y: by + 3 * u, col: cols[(L.garland.length) % cols.length], ph: r() * TAU });
        }
      }
    }

    function drawFireplace(b) {
      const { u } = L, F = L.fire, r = rng(3);
      const left = F.x - F.w / 2, top = F.base - F.h, bot = F.base - 16 * u;
      // венок над камином
      const wx = F.x, wy = top - 75 * u;
      if (wy > L.gy + 40 * u && wx + 60 * u < L.win.x - 80 * u) {
        for (let i = 0; i < 26; i++) {
          const a = (i / 26) * TAU; b.fillStyle = i % 2 ? '#1d6b3a' : '#145530';
          b.beginPath(); b.arc(wx + Math.cos(a) * 34 * u, wy + Math.sin(a) * 34 * u, 12 * u, 0, TAU); b.fill();
        }
        for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3; b.fillStyle = '#e02840'; b.beginPath(); b.arc(wx + Math.cos(a) * 36 * u, wy + Math.sin(a) * 36 * u, 3.6 * u, 0, TAU); b.fill(); }
        b.fillStyle = '#d4243a';
        b.beginPath(); b.ellipse(wx - 11 * u, wy + 34 * u, 12 * u, 7 * u, -0.4, 0, TAU); b.ellipse(wx + 11 * u, wy + 34 * u, 12 * u, 7 * u, 0.4, 0, TAU); b.fill();
        b.beginPath(); b.moveTo(wx - 3 * u, wy + 36 * u); b.lineTo(wx - 12 * u, wy + 60 * u); b.lineTo(wx - 4 * u, wy + 56 * u); b.lineTo(wx + 2 * u, wy + 38 * u);
        b.moveTo(wx + 3 * u, wy + 36 * u); b.lineTo(wx + 12 * u, wy + 60 * u); b.lineTo(wx + 4 * u, wy + 56 * u); b.lineTo(wx - 2 * u, wy + 38 * u); b.fill();
        b.fillStyle = '#ff5a6e'; b.beginPath(); b.arc(wx, wy + 34 * u, 5 * u, 0, TAU); b.fill();
      }
      // кирпичный портал
      b.fillStyle = '#7c3322'; b.fillRect(left, top + 26 * u, F.w, bot - top - 26 * u);
      const bh = 18 * u, bw = 40 * u;
      for (let row = 0, y = top + 26 * u; y < bot; row++, y += bh) {
        for (let x = left - (row % 2) * bw / 2; x < left + F.w; x += bw) {
          const x0 = Math.max(left, x), x1 = Math.min(left + F.w, x + bw), y1 = Math.min(bot, y + bh);
          const v = r();
          b.fillStyle = `rgb(${110 + v * 40 | 0},${40 + v * 18 | 0},${28 + v * 10 | 0})`;
          b.fillRect(x0 + 1.2 * u, y + 1.2 * u, x1 - x0 - 2.4 * u, y1 - y - 2.4 * u);
        }
      }
      // топка с аркой
      const bw2 = 200 * u, bh2 = 165 * u, bx = F.x - bw2 / 2, by = bot - bh2, ar = bw2 / 2;
      const box = new Path2D();
      box.moveTo(bx, bot); box.lineTo(bx, by + ar * 0.6); box.ellipse(F.x, by + ar * 0.6, ar, ar * 0.6, 0, Math.PI, 0); box.lineTo(bx + bw2, bot); box.closePath();
      L.box = { path: box, x: F.x, y: bot, w: bw2, h: bh2 };
      b.strokeStyle = '#4f1e14'; b.lineWidth = 16 * u; b.stroke(box);
      const ig = b.createRadialGradient(F.x, bot, 10 * u, F.x, bot - 40 * u, 150 * u); ig.addColorStop(0, '#3a1206'); ig.addColorStop(1, '#0b0403');
      b.fillStyle = ig; b.fill(box);
      // решётка и дрова
      b.save(); b.clip(box);
      b.fillStyle = '#2a1a14'; b.fillRect(F.x - 80 * u, bot - 10 * u, 160 * u, 6 * u);
      const log = (x, y, w, a) => {
        b.save(); b.translate(x, y); b.rotate(a);
        b.fillStyle = lin(b, 0, -11 * u, 0, 11 * u, ['#7a4a26', '#4a2a14', '#2a160a']); rr(b, -w / 2, -11 * u, w, 22 * u, 10 * u); b.fill();
        b.fillStyle = '#c49a6c'; ell(b, w / 2 - 4 * u, 0, 6 * u, 10 * u, '#c49a6c');
        b.strokeStyle = '#8a6440'; b.lineWidth = 1.2 * u; ell(b, w / 2 - 4 * u, 0, 3 * u, 5 * u); b.stroke();
        b.restore();
      };
      log(F.x - 10 * u, bot - 18 * u, 150 * u, -0.08); log(F.x + 14 * u, bot - 30 * u, 130 * u, 0.18);
      b.restore();
      // каменное основание
      b.fillStyle = lin(b, 0, bot, 0, bot + 24 * u, ['#7a7480', '#4b4650']); rr(b, left - 22 * u, bot, F.w + 44 * u, 24 * u, 4 * u); b.fill();
      // полка
      b.fillStyle = lin(b, 0, top, 0, top + 28 * u, ['#7e5030', '#5a361d', '#3a2212']); rr(b, left - 26 * u, top, F.w + 52 * u, 28 * u, 4 * u); b.fill();
      b.fillStyle = 'rgba(255,220,170,0.25)'; b.fillRect(left - 24 * u, top + 1 * u, F.w + 48 * u, 2 * u);
      // хвойная гирлянда на полке
      for (let x = left - 20 * u; x < left + F.w + 20 * u; x += 11 * u) {
        b.fillStyle = r() > 0.5 ? '#1d6b3a' : '#14502c'; b.beginPath(); b.arc(x, top + 28 * u + Math.sin(x / (14 * u)) * 3 * u, 9 * u, 0, TAU); b.fill();
        if (r() > 0.6) { b.fillStyle = '#e02840'; b.beginPath(); b.arc(x + 3 * u, top + 30 * u, 3 * u, 0, TAU); b.fill(); }
      }
      // носки
      const cols = ['#c8182e', '#1d7a46', '#c8182e'];
      [-95, 0, 95].forEach((dx, i) => {
        const sx = F.x + dx * u, sy = top + 36 * u;
        b.strokeStyle = '#e8c070'; b.lineWidth = 1.5 * u; b.beginPath(); b.moveTo(sx, top + 26 * u); b.lineTo(sx, sy); b.stroke();
        b.fillStyle = cols[i]; rr(b, sx - 14 * u, sy + 8 * u, 28 * u, 46 * u, 4 * u); b.fill();
        ell(b, sx + 6 * u, sy + 54 * u, 22 * u, 12 * u, cols[i]);
        b.fillStyle = 'rgba(255,255,255,0.85)'; for (const yy of [24, 38]) b.fillRect(sx - 14 * u, sy + yy * u, 28 * u, 4 * u);
        b.fillStyle = '#f6f2ea'; rr(b, sx - 17 * u, sy, 34 * u, 13 * u, 5 * u); b.fill();
      });
      // свечи на полке
      for (const dx of [-F.w / 2 + 18 * u, F.w / 2 - 18 * u]) {
        const cx = F.x + dx;
        b.fillStyle = '#c9952e'; ell(b, cx, top, 13 * u, 4 * u, '#c9952e');
        b.fillStyle = lin(b, cx - 6 * u, 0, cx + 6 * u, 0, ['#fff4dc', '#e8d6b0']); b.fillRect(cx - 6 * u, top - 40 * u, 12 * u, 40 * u);
        L.candles.push({ x: cx, y: top - 40 * u, s: 1 });
      }
    }

    function drawTree(b) {
      const { u } = L, T = L.tree, r = rng(21);
      const base = T.base, standH = 38 * u, yBot = base - standH, bodyH = T.h - standH, yTop = yBot - bodyH * 0.94;
      ell(b, T.x, base + 4 * u, T.w * 0.62, 18 * u, 'rgba(0,0,0,0.35)');
      b.fillStyle = '#4a2a14'; b.fillRect(T.x - 12 * u, yBot - 10 * u, 24 * u, 20 * u);
      b.fillStyle = lin(b, T.x - 30 * u, 0, T.x + 30 * u, 0, ['#b51d33', '#7e1022']); rr(b, T.x - 30 * u, yBot, 60 * u, standH, 6 * u); b.fill();
      b.fillStyle = '#e0b04a'; b.fillRect(T.x - 30 * u, yBot + 14 * u, 60 * u, 6 * u);
      const tiers = [];
      for (let i = 0; i < 4; i++) {
        const t0 = yTop + i * bodyH * 0.2, t1 = yTop + bodyH * (0.32 + i * 0.226), hw = T.w * (0.2 + i * 0.105) * 1.1;
        tiers.push({ t0, t1, hw });
      }
      for (let i = 3; i >= 0; i--) {
        const { t0, t1, hw } = tiers[i];
        b.fillStyle = lin(b, T.x - hw, 0, T.x + hw, 0, ['#2e8a4b', '#1b6a37', '#0e4424']);
        b.beginPath(); b.moveTo(T.x, t0);
        b.lineTo(T.x + hw, t1);
        const n = 4 + i;
        for (let k = n; k > 0; k--) { const x0 = T.x - hw + (2 * hw * k) / n, x1 = T.x - hw + (2 * hw * (k - 1)) / n; b.quadraticCurveTo((x0 + x1) / 2, t1 + 14 * u, x1, t1); }
        b.closePath(); b.fill();
        // иголки и снежок на ветках
        for (let k = 0; k < 40 + i * 14; k++) {
          const yy = t0 + (t1 - t0) * (0.15 + r() * 0.85), half = hw * (yy - t0) / (t1 - t0), xx = T.x + (r() * 2 - 1) * half * 0.95;
          b.strokeStyle = r() > 0.5 ? 'rgba(80,170,100,0.35)' : 'rgba(0,30,10,0.35)'; b.lineWidth = 1.6 * u;
          b.beginPath(); b.moveTo(xx, yy); b.lineTo(xx + (xx > T.x ? 6 : -6) * u, yy + 4 * u); b.stroke();
        }
        b.fillStyle = 'rgba(240,248,255,0.7)';
        for (let k = 0; k <= 4 + i; k++) { const x = T.x - hw + (2 * hw * k) / (4 + i); b.beginPath(); b.ellipse(x, t1 + 1 * u, 7 * u, 3 * u, 0, 0, TAU); b.fill(); }
      }
      // мишура
      b.strokeStyle = 'rgba(255,215,110,0.75)'; b.lineWidth = 2.2 * u;
      tiers.forEach(({ t0, t1, hw }, i) => {
        if (i === 0) return;
        const yy = t1 - (t1 - t0) * 0.3, half = hw * (yy - t0) / (t1 - t0);
        b.beginPath(); b.moveTo(T.x - half * 0.9, yy - 14 * u); b.quadraticCurveTo(T.x, yy + 10 * u, T.x + half * 0.9, yy - 4 * u); b.stroke();
      });
      // игрушки
      const bc = ['#e02840', '#f2c14e', '#3b8ff0', '#d9dde6', '#b04ae0'];
      for (let k = 0; k < 22; k++) {
        const ti = tiers[1 + (k % 3)], yy = ti.t0 + (ti.t1 - ti.t0) * (0.4 + r() * 0.5), half = ti.hw * (yy - ti.t0) / (ti.t1 - ti.t0);
        const xx = T.x + (r() * 2 - 1) * half * 0.8, rad = (6 + r() * 3) * u, col = bc[k % bc.length];
        b.strokeStyle = 'rgba(200,200,200,0.5)'; b.lineWidth = 1 * u; b.beginPath(); b.moveTo(xx, yy - rad - 4 * u); b.lineTo(xx, yy - rad); b.stroke();
        const g = b.createRadialGradient(xx - rad * 0.35, yy - rad * 0.35, rad * 0.1, xx, yy, rad); g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, col); g.addColorStop(1, 'rgba(0,0,0,0.6)');
        b.fillStyle = g; b.beginPath(); b.arc(xx, yy, rad, 0, TAU); b.fill();
      }
      // места огоньков
      const lc = ['#ffe27a', '#ff4d6d', '#5ab8ff', '#4cd98a', '#ffb84a', '#ff7ad9'];
      tiers.forEach(({ t0, t1, hw }, i) => {
        for (const f of [0.55, 0.92]) {
          const yy = t0 + (t1 - t0) * f, half = hw * f, n = Math.round(3 + i * 1.6 + f * 2);
          for (let k = 0; k < n; k++) {
            const tt = (k + 0.5) / n, x = T.x - half * 0.92 + tt * half * 1.84, y = yy - 8 * u + Math.sin(tt * Math.PI) * 10 * u;
            L.lights.push({ x, y, col: lc[L.lights.length % lc.length], ph: r() * TAU });
          }
        }
      });
      L.star = { x: T.x, y: yTop - 4 * u, r: 20 * u };
      // подарки
      const gift = (x, y, w, h, col, rib) => {
        b.fillStyle = col; b.fillRect(x - w / 2, y - h, w, h);
        b.fillStyle = 'rgba(0,0,0,0.18)'; b.fillRect(x + w * 0.15, y - h, w * 0.35, h);
        b.fillStyle = rib; b.fillRect(x - 4 * u, y - h, 8 * u, h); b.fillRect(x - w / 2, y - h * 0.55, w, 7 * u);
        b.beginPath(); b.ellipse(x - 9 * u, y - h - 5 * u, 10 * u, 6 * u, -0.5, 0, TAU); b.ellipse(x + 9 * u, y - h - 5 * u, 10 * u, 6 * u, 0.5, 0, TAU); b.fill();
      };
      gift(T.x - 88 * u, base + 8 * u, 74 * u, 56 * u, '#c8182e', '#f2c14e');
      gift(T.x + 82 * u, base + 6 * u, 60 * u, 48 * u, '#2f6fd6', '#e6ecf5');
      gift(T.x - 14 * u, base + 30 * u, 50 * u, 38 * u, '#1d8a4a', '#e02840');
      gift(T.x + 40 * u, base + 34 * u, 38 * u, 30 * u, '#9a3ad6', '#ffe27a');
    }

    function drawTable(b) {
      const { u } = L, Tb = L.table, x = Tb.x, y = Tb.y, rx = Tb.rx, ry = Tb.ry, r = rng(9);
      // скатерть
      b.fillStyle = lin(b, 0, y, 0, H, ['#efe6d8', '#d8cab4', '#b8a88f']);
      b.beginPath(); b.moveTo(x - rx, y); b.bezierCurveTo(x - rx - 10 * u, y + 80 * u, x - rx - 18 * u, H, x - rx - 22 * u, H + 10 * u);
      b.lineTo(x + rx + 22 * u, H + 10 * u); b.bezierCurveTo(x + rx + 18 * u, H, x + rx + 10 * u, y + 80 * u, x + rx, y); b.closePath(); b.fill();
      b.strokeStyle = 'rgba(120,100,70,0.25)'; b.lineWidth = 2 * u;
      for (let k = -4; k <= 4; k++) { b.beginPath(); b.moveTo(x + k * rx * 0.24, y + ry); b.quadraticCurveTo(x + k * rx * 0.25, (y + H) / 2, x + k * rx * 0.27, H); b.stroke(); }
      b.fillStyle = lin(b, 0, y - ry, 0, y + ry, ['#fbf6ee', '#efe6d8']); ell(b, x, y, rx, ry); b.fill();
      // красная дорожка
      b.fillStyle = '#b3162c';
      b.beginPath(); b.moveTo(x - 50 * u, y - ry * 0.98); b.lineTo(x + 50 * u, y - ry * 0.98); b.lineTo(x + 62 * u, y + ry); b.lineTo(x + 62 * u, H + 5 * u); b.lineTo(x - 62 * u, H + 5 * u); b.lineTo(x - 62 * u, y + ry); b.closePath(); b.fill();
      b.fillStyle = '#e0b04a'; b.fillRect(x - 62 * u, y + ry, 124 * u, 3 * u);
      for (const sx of [-54, 50]) b.fillRect(x + sx * u, y + ry, 4 * u, H - y);
      for (let k = 0; k < 5; k++) { const sy = y + ry + 30 * u + k * 34 * u; b.fillStyle = 'rgba(255,255,255,0.75)'; b.font = `${14 * u}px serif`; b.textAlign = 'center'; b.fillText('❄', x, sy); }

      const shadow = (cx, cy, w) => ell(b, cx, cy, w, w * 0.22, 'rgba(90,60,30,0.22)');
      // --- задний ряд ---
      // мандарины
      const mx = x - rx * 0.6, my = y - ry * 0.62;
      shadow(mx, my + 6 * u, 44 * u);
      b.fillStyle = 'rgba(200,225,245,0.55)'; b.beginPath(); b.ellipse(mx, my - 4 * u, 40 * u, 8 * u, 0, 0, Math.PI); b.lineTo(mx - 28 * u, my + 4 * u); b.fill();
      for (const [dx, dy] of [[-22, -8], [-8, -10], [8, -10], [22, -8], [-14, -22], [2, -24], [16, -21], [-4, -36]]) {
        const ox = mx + dx * u, oy = my + dy * u, rr2 = 11 * u;
        const g = b.createRadialGradient(ox - 4 * u, oy - 4 * u, 1, ox, oy, rr2); g.addColorStop(0, '#ffc266'); g.addColorStop(0.6, '#ff8a1a'); g.addColorStop(1, '#c95a00');
        b.fillStyle = g; b.beginPath(); b.arc(ox, oy, rr2, 0, TAU); b.fill();
      }
      b.fillStyle = '#2f8a3c'; b.beginPath(); b.ellipse(mx + 4 * u, my - 48 * u, 8 * u, 3.5 * u, -0.5, 0, TAU); b.fill();
      b.fillStyle = 'rgba(220,240,255,0.65)'; b.beginPath(); b.ellipse(mx, my, 40 * u, 9 * u, 0, 0, Math.PI); b.fill();
      // высокие свечи
      for (const fx of [-0.36, 0.3]) {
        const cx = x + rx * fx, cy = y - ry * 0.45;
        shadow(cx, cy + 4 * u, 16 * u);
        b.fillStyle = '#c9952e'; ell(b, cx, cy, 14 * u, 4.5 * u, '#c9952e'); b.fillRect(cx - 3 * u, cy - 14 * u, 6 * u, 14 * u); ell(b, cx, cy - 14 * u, 9 * u, 3 * u, '#e0b04a');
        b.fillStyle = lin(b, cx - 6 * u, 0, cx + 6 * u, 0, ['#e8384e', '#a8102a']); b.fillRect(cx - 6 * u, cy - 74 * u, 12 * u, 60 * u);
        b.fillStyle = '#f0506a'; ell(b, cx, cy - 74 * u, 6 * u, 2 * u, '#f0506a');
        L.candles.push({ x: cx, y: cy - 74 * u, s: 1.15 });
      }
      // шампанское
      const bx = x + rx * 0.66, by = y - ry * 0.2;
      shadow(bx, by + 4 * u, 20 * u);
      b.fillStyle = lin(b, bx - 16 * u, 0, bx + 16 * u, 0, ['#1c4a2a', '#0b2a16', '#06180c']);
      rr(b, bx - 16 * u, by - 76 * u, 32 * u, 76 * u, 6 * u); b.fill();
      b.beginPath(); b.moveTo(bx - 16 * u, by - 70 * u); b.quadraticCurveTo(bx - 14 * u, by - 96 * u, bx - 6 * u, by - 102 * u); b.lineTo(bx + 6 * u, by - 102 * u); b.quadraticCurveTo(bx + 14 * u, by - 96 * u, bx + 16 * u, by - 70 * u); b.fill();
      b.fillStyle = lin(b, bx - 7 * u, 0, bx + 7 * u, 0, ['#ffe08a', '#b8862a']); rr(b, bx - 7 * u, by - 128 * u, 14 * u, 34 * u, 3 * u); b.fill();
      b.fillStyle = '#f5ecd6'; rr(b, bx - 13 * u, by - 52 * u, 26 * u, 22 * u, 3 * u); b.fill();
      b.fillStyle = '#b3162c'; b.fillRect(bx - 13 * u, by - 45 * u, 26 * u, 4 * u);
      b.fillStyle = 'rgba(255,255,255,0.22)'; b.fillRect(bx - 11 * u, by - 72 * u, 4 * u, 60 * u);
      // --- передний ряд ---
      // курица на блюде
      const cx = x, cy = y + ry * 0.05;
      shadow(cx, cy + 10 * u, 70 * u);
      ell(b, cx, cy + 4 * u, 74 * u, 20 * u, '#d6dbe2'); ell(b, cx, cy + 2 * u, 66 * u, 16 * u, '#ffffff');
      for (let k = 0; k < 14; k++) { const a = r() * TAU; b.fillStyle = k % 3 ? '#3fa34a' : '#e8303a'; b.beginPath(); b.arc(cx + Math.cos(a) * 54 * u, cy + 2 * u + Math.sin(a) * 11 * u, (k % 3 ? 4 : 5) * u, 0, TAU); b.fill(); }
      const cg = b.createRadialGradient(cx - 14 * u, cy - 26 * u, 4 * u, cx, cy - 12 * u, 48 * u); cg.addColorStop(0, '#f6c27a'); cg.addColorStop(0.5, '#d4822e'); cg.addColorStop(1, '#8a4512');
      b.fillStyle = cg; b.beginPath(); b.ellipse(cx, cy - 14 * u, 42 * u, 26 * u, 0, 0, TAU); b.fill();
      for (const s of [-1, 1]) {
        b.fillStyle = '#c06a22'; b.beginPath(); b.ellipse(cx + s * 30 * u, cy - 4 * u, 16 * u, 10 * u, s * 0.5, 0, TAU); b.fill();
        b.fillStyle = '#f4ead8'; b.fillRect(cx + s * 44 * u - 3 * u, cy + 1 * u, 6 * u, 6 * u);
        b.fillStyle = '#ffffff'; b.beginPath(); b.arc(cx + s * 46 * u, cy + 6 * u, 5 * u, 0, TAU); b.fill();
      }
      b.fillStyle = 'rgba(255,240,200,0.45)'; b.beginPath(); b.ellipse(cx - 12 * u, cy - 28 * u, 14 * u, 5 * u, -0.3, 0, TAU); b.fill();
      L.steam = { x: cx, y: cy - 40 * u };
      // оливье
      const ox = x - rx * 0.42, oy = y + ry * 0.42;
      shadow(ox, oy + 8 * u, 40 * u);
      b.fillStyle = 'rgba(190,220,245,0.6)'; b.beginPath(); b.ellipse(ox, oy - 6 * u, 40 * u, 26 * u, 0, 0, Math.PI); b.fill();
      b.fillStyle = '#f0e0a0'; b.beginPath(); b.ellipse(ox, oy - 8 * u, 36 * u, 9 * u, 0, Math.PI, TAU); b.quadraticCurveTo(ox, oy - 40 * u, ox - 36 * u, oy - 8 * u); b.fill();
      for (let k = 0; k < 22; k++) { b.fillStyle = ['#5fb84a', '#f08a3c', '#f8f2d8', '#e7c26a'][k % 4]; b.beginPath(); b.arc(ox + (r() * 2 - 1) * 28 * u, oy - 10 * u - r() * 16 * u, 2.6 * u, 0, TAU); b.fill(); }
      b.strokeStyle = '#3f9a3a'; b.lineWidth = 1.6 * u; b.beginPath(); b.moveTo(ox - 3 * u, oy - 26 * u); b.lineTo(ox + 2 * u, oy - 34 * u); b.moveTo(ox + 2 * u, oy - 34 * u); b.lineTo(ox + 8 * u, oy - 30 * u); b.stroke();
      b.strokeStyle = 'rgba(230,245,255,0.8)'; b.lineWidth = 2 * u; ell(b, ox, oy - 7 * u, 40 * u, 10 * u); b.stroke();
      // бутерброды с икрой
      const sx = x + rx * 0.4, sy = y + ry * 0.45;
      shadow(sx, sy + 6 * u, 44 * u);
      ell(b, sx, sy, 46 * u, 13 * u, '#e4e8ee'); ell(b, sx, sy - 1 * u, 40 * u, 10 * u, '#ffffff');
      for (const dx of [-24, 0, 24]) {
        const px = sx + dx * u, py = sy - 4 * u;
        b.fillStyle = '#d9a35e'; b.beginPath(); b.moveTo(px - 13 * u, py + 4 * u); b.lineTo(px + 9 * u, py + 4 * u); b.lineTo(px + 13 * u, py - 6 * u); b.lineTo(px - 9 * u, py - 6 * u); b.closePath(); b.fill();
        b.fillStyle = '#fff3c4'; b.beginPath(); b.moveTo(px - 11 * u, py + 2 * u); b.lineTo(px + 8 * u, py + 2 * u); b.lineTo(px + 11 * u, py - 5 * u); b.lineTo(px - 8 * u, py - 5 * u); b.closePath(); b.fill();
        for (let k = 0; k < 9; k++) { b.fillStyle = k % 2 ? '#ff6a2a' : '#e8461a'; b.beginPath(); b.arc(px + (r() * 2 - 1) * 8 * u, py - 1.5 * u + (r() * 2 - 1) * 2.5 * u, 1.9 * u, 0, TAU); b.fill(); }
        b.fillStyle = '#3f9a3a'; b.beginPath(); b.arc(px + 4 * u, py - 3 * u, 1.6 * u, 0, TAU); b.fill();
      }
      // торт
      const kx = x - rx * 0.78, ky = y + ry * 0.4;
      shadow(kx, ky + 6 * u, 42 * u);
      ell(b, kx, ky + 2 * u, 40 * u, 10 * u, '#d8dde4'); b.fillStyle = '#b8bec8'; b.fillRect(kx - 3 * u, ky - 2 * u, 6 * u, 4 * u);
      const tier = (ty, tw, th) => {
        b.fillStyle = lin(b, kx - tw, 0, kx + tw, 0, ['#ffe9ef', '#ffd2dd', '#f2b4c4']); b.fillRect(kx - tw, ty - th, tw * 2, th); ell(b, kx, ty, tw, tw * 0.25); b.fill();
        ell(b, kx, ty - th, tw, tw * 0.25, '#fff6f8');
        b.fillStyle = '#c8182e'; for (let k = 0; k < 7; k++) { const dx = -tw + (k + 0.5) * (2 * tw / 7); b.beginPath(); b.ellipse(kx + dx, ty - th + 3 * u, 3 * u, 5 * u + (k % 2) * 3 * u, 0, 0, TAU); b.fill(); }
      };
      tier(ky - 4 * u, 32 * u, 26 * u); tier(ky - 30 * u, 21 * u, 20 * u);
      for (const dx of [-8, 0, 8]) { b.fillStyle = '#e0203a'; b.beginPath(); b.arc(kx + dx * u, ky - 54 * u, 4.5 * u, 0, TAU); b.fill(); b.fillStyle = '#3f9a3a'; b.fillRect(kx + dx * u - 1 * u, ky - 61 * u, 2 * u, 4 * u); }
      // бокалы
      for (const fx of [0.86, 0.98]) {
        const gx = x + rx * fx - 10 * u, gy = y + ry * 0.2 + (fx > 0.9 ? 10 * u : 0);
        shadow(gx, gy + 3 * u, 12 * u);
        ell(b, gx, gy, 10 * u, 3 * u, 'rgba(230,240,255,0.75)');
        b.fillStyle = 'rgba(230,240,255,0.7)'; b.fillRect(gx - 1 * u, gy - 20 * u, 2 * u, 20 * u);
        b.fillStyle = 'rgba(245,215,110,0.85)'; b.beginPath(); b.moveTo(gx - 8 * u, gy - 58 * u); b.lineTo(gx + 8 * u, gy - 58 * u); b.lineTo(gx + 6 * u, gy - 24 * u); b.quadraticCurveTo(gx, gy - 18 * u, gx - 6 * u, gy - 24 * u); b.closePath(); b.fill();
        b.strokeStyle = 'rgba(230,240,255,0.8)'; b.lineWidth = 1.2 * u;
        b.beginPath(); b.moveTo(gx - 9 * u, gy - 66 * u); b.lineTo(gx - 6 * u, gy - 24 * u); b.quadraticCurveTo(gx, gy - 17 * u, gx + 6 * u, gy - 24 * u); b.lineTo(gx + 9 * u, gy - 66 * u); b.stroke();
        L.flutes.push({ x: gx, top: gy - 57 * u, bot: gy - 24 * u, w: 6 * u });
      }
    }

    function drawStatic(b) {
      b.clearRect(0, 0, W, H);
      drawWall(b); drawGarlandWire(b); drawWindow(b); drawFireplace(b); drawTree(b); drawTable(b);
      const o2 = ov.getContext('2d'); o2.setTransform(D, 0, 0, D, 0, 0); o2.clearRect(0, 0, W, H);
      const v = o2.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.8);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)');
      o2.fillStyle = v; o2.fillRect(0, 0, W, H);
      if (o.dim) { o2.fillStyle = `rgba(8,5,12,${o.dim})`; o2.fillRect(0, 0, W, H); }
    }

    function initParticles() {
      const { win: G, u } = L;
      const n = Math.round(Math.max(30, (G.w * G.h) / (900 * u * u)));
      snow = Array.from({ length: n }, () => ({ x: Math.random() * G.w, y: Math.random() * G.h, r: (0.8 + Math.random() * 2) * u, v: (14 + Math.random() * 26) * u, w: Math.random() * TAU }));
      sparks = []; bubbles = [];
    }

    function fit() {
      const rc = cv.getBoundingClientRect();
      W = Math.max(1, rc.width); H = Math.max(1, rc.height);
      D = Math.min(o.maxDpr || 1.5, devicePixelRatio || 1);
      cv.width = Math.round(W * D); cv.height = Math.round(H * D);
      bg.width = ov.width = cv.width; bg.height = ov.height = cv.height;
      L = layout();
      const b = bg.getContext('2d'); b.setTransform(D, 0, 0, D, 0, 0);
      drawStatic(b); initParticles();
    }

    // ---------- анимация ----------
    function glow(x, y, rad, col, a) {
      const g = c.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }

    function frame(t, dt) {
      const { u } = L;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(bg, 0, 0);
      c.setTransform(D, 0, 0, D, 0, 0);
      const flick = 0.62 + 0.2 * Math.sin(t * 7.3) + 0.12 * Math.sin(t * 13.1 + 1) + 0.06 * Math.sin(t * 23.7 + 2);

      // снеговик машет и снег за окном
      const G = L.win;
      c.save(); c.beginPath(); c.rect(G.x, G.y, G.w, G.h); c.clip();
      const S = L.snowman, ang = -0.75 + 0.4 * Math.sin(t * 3.2);
      c.strokeStyle = '#5b3a1e'; c.lineWidth = 3 * S.u; c.lineCap = 'round';
      const ex = S.x + Math.cos(ang) * 34 * S.u, ey = S.y + Math.sin(ang) * 34 * S.u;
      c.beginPath(); c.moveTo(S.x, S.y); c.lineTo(ex, ey);
      c.moveTo(S.x + Math.cos(ang) * 24 * S.u, S.y + Math.sin(ang) * 24 * S.u); c.lineTo(S.x + Math.cos(ang - 0.6) * 34 * S.u, S.y + Math.sin(ang - 0.6) * 34 * S.u); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.9)'; c.beginPath();
      for (const f of snow) {
        f.y += f.v * dt; f.w += dt * 1.4; f.x += Math.sin(f.w) * 12 * u * dt;
        if (f.y > G.h) { f.y = -4; f.x = Math.random() * G.w; }
        if (f.x < 0) f.x += G.w; else if (f.x > G.w) f.x -= G.w;
        c.moveTo(G.x + f.x + f.r, G.y + f.y); c.arc(G.x + f.x, G.y + f.y, f.r, 0, TAU);
      }
      c.fill(); c.restore();
      c.fillStyle = '#6b4325';
      c.fillRect(G.x + G.w / 2 - 4 * u, G.y, 8 * u, G.h); c.fillRect(G.x, G.y + G.h * 0.45 - 4 * u, G.w, 8 * u);

      // огонь
      const B = L.box;
      c.save(); c.clip(B.path); c.globalCompositeOperation = 'lighter';
      glow(B.x, B.y - 20 * u, 120 * u, '255,90,20', 0.35 * flick);
      const by = B.y - 30 * u;
      const layer = (scale, stops) => {
        for (let i = 0; i < 8; i++) {
          const ci = 1 - Math.abs(i - 3.5) / 3.5;
          const bx = B.x - 72 * u + i * 20.5 * u + 4 * u * Math.sin(t * 3 + i);
          const hh = (34 + 70 * ci + 18 * Math.sin(t * 4.1 + i * 1.7) + 12 * Math.sin(t * 7.9 + i * 2.3)) * u * scale;
          const w2 = 15 * u * (0.6 + scale * 0.6), sx = 9 * u * Math.sin(t * 5.2 + i * 1.3);
          const g = c.createLinearGradient(0, by, 0, by - hh);
          stops.forEach(([p, col]) => g.addColorStop(p, col));
          c.fillStyle = g;
          c.beginPath(); c.moveTo(bx - w2, by + 8 * u);
          c.quadraticCurveTo(bx - w2 * 1.1, by - hh * 0.45, bx + sx, by - hh);
          c.quadraticCurveTo(bx + w2 * 1.1, by - hh * 0.45, bx + w2, by + 8 * u); c.closePath(); c.fill();
        }
      };
      layer(1, [[0, 'rgba(255,120,30,0.8)'], [0.5, 'rgba(230,60,15,0.5)'], [1, 'rgba(180,20,5,0)']]);
      layer(0.7, [[0, 'rgba(255,200,80,0.85)'], [0.6, 'rgba(255,130,30,0.45)'], [1, 'rgba(255,90,20,0)']]);
      layer(0.38, [[0, 'rgba(255,250,210,0.9)'], [1, 'rgba(255,220,120,0)']]);
      if (Math.random() < dt * 9) sparks.push({ x: B.x + (Math.random() - 0.5) * 120 * u, y: by - 10 * u, vx: (Math.random() - 0.5) * 30 * u, vy: -(60 + Math.random() * 70) * u, life: 1 });
      sparks = sparks.filter((p) => (p.life -= dt * 0.9) > 0);
      for (const p of sparks) { p.x += p.vx * dt + Math.sin(t * 6 + p.y) * 0.3 * u; p.y += p.vy * dt; c.fillStyle = `rgba(255,${180 + p.life * 60 | 0},90,${p.life})`; c.fillRect(p.x, p.y, 2.2 * u, 2.2 * u); }
      c.restore();

      // свет от камина на комнату
      c.globalCompositeOperation = 'lighter';
      const F = L.fire;
      glow(F.x, B.y - 60 * u, 560 * u, '255,120,40', 0.13 * flick);
      c.save(); c.translate(F.x, L.fy + 70 * u); c.scale(1, 0.22); glow(0, 0, 320 * u, '255,140,50', 0.22 * flick); c.restore();

      // гирлянда на стене
      for (let i = 0; i < L.garland.length; i++) {
        const g = L.garland[i], on = Math.sin(t * 2.4 - i * 0.55) > -0.2;
        c.fillStyle = on ? g.col : 'rgba(80,80,90,0.9)';
        c.globalCompositeOperation = 'source-over';
        c.beginPath(); c.ellipse(g.x, g.y + 4 * u, 3.6 * u, 5.4 * u, 0, 0, TAU); c.fill();
        if (on) { c.globalCompositeOperation = 'lighter'; glow(g.x, g.y + 4 * u, 18 * u, hex(g.col), 0.45); }
      }
      // огоньки на ёлке
      for (const l of L.lights) {
        const k = 0.5 + 0.5 * Math.sin(t * 2.2 + l.ph);
        c.globalCompositeOperation = 'source-over';
        c.fillStyle = l.col; c.globalAlpha = 0.35 + 0.65 * k;
        c.beginPath(); c.arc(l.x, l.y, 3.2 * u, 0, TAU); c.fill(); c.globalAlpha = 1;
        c.globalCompositeOperation = 'lighter'; glow(l.x, l.y, 16 * u, hex(l.col), 0.5 * k);
      }
      // звезда
      const st = L.star, pulse = 0.75 + 0.25 * Math.sin(t * 2.6);
      c.globalCompositeOperation = 'lighter'; glow(st.x, st.y, 70 * u * pulse, '255,220,110', 0.4);
      c.globalCompositeOperation = 'source-over';
      c.save(); c.translate(st.x, st.y); c.rotate(Math.sin(t * 0.8) * 0.08);
      c.fillStyle = lin(c, 0, -st.r, 0, st.r, ['#fff6c0', '#ffcf3a', '#e09a10']);
      c.beginPath(); for (let k = 0; k < 10; k++) { const rad = k % 2 ? st.r * 0.42 : st.r, a = -Math.PI / 2 + (k * Math.PI) / 5; c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } c.closePath(); c.fill();
      c.restore();

      // свечи
      for (const cd of L.candles) {
        const s = cd.s * u, h = (14 + 3 * Math.sin(t * 11 + cd.x) + 2 * Math.sin(t * 17 + cd.y)) * s, sw = Math.sin(t * 6 + cd.x) * 2 * s;
        c.globalCompositeOperation = 'lighter'; glow(cd.x, cd.y - h * 0.5, 60 * s, '255,170,60', 0.28 * flick + 0.1);
        c.globalCompositeOperation = 'source-over';
        c.strokeStyle = '#2a1a10'; c.lineWidth = 1.2 * s; c.beginPath(); c.moveTo(cd.x, cd.y); c.lineTo(cd.x, cd.y - 3 * s); c.stroke();
        const g = c.createLinearGradient(0, cd.y, 0, cd.y - h); g.addColorStop(0, 'rgba(80,140,255,0.9)'); g.addColorStop(0.25, '#fff3c0'); g.addColorStop(0.7, '#ffb53a'); g.addColorStop(1, 'rgba(255,120,30,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(cd.x - 3.6 * s, cd.y - 2 * s); c.quadraticCurveTo(cd.x - 4.5 * s, cd.y - h * 0.5, cd.x + sw, cd.y - h); c.quadraticCurveTo(cd.x + 4.5 * s, cd.y - h * 0.5, cd.x + 3.6 * s, cd.y - 2 * s); c.closePath(); c.fill();
      }

      // пар над курицей
      const sm = L.steam;
      c.lineCap = 'round';
      for (let k = 0; k < 3; k++) {
        const ph = (t * 0.45 + k / 3) % 1, x0 = sm.x + (k - 1) * 18 * u;
        c.strokeStyle = `rgba(255,255,255,${0.16 * Math.sin(ph * Math.PI)})`; c.lineWidth = (8 + ph * 8) * u;
        c.beginPath();
        for (let j = 0; j <= 12; j++) { const yy = sm.y - ph * 30 * u - j * 5 * u, xx = x0 + Math.sin(j * 0.6 + t * 2 + k) * 6 * u; j ? c.lineTo(xx, yy) : c.moveTo(xx, yy); }
        c.stroke();
      }
      // пузырьки в бокалах
      for (const fl of L.flutes) if (Math.random() < dt * 6) bubbles.push({ x: fl.x + (Math.random() - 0.5) * fl.w, y: fl.bot, top: fl.top, v: (14 + Math.random() * 16) * u });
      bubbles = bubbles.filter((p) => (p.y -= p.v * dt) > p.top);
      c.fillStyle = 'rgba(255,255,240,0.85)';
      for (const p of bubbles) { c.beginPath(); c.arc(p.x + Math.sin(p.y * 0.3) * 0.6 * u, p.y, 1.1 * u, 0, TAU); c.fill(); }

      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(ov, 0, 0);
    }
    const hexCache = {};
    function hex(h) { return hexCache[h] || (hexCache[h] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',')); }

    function loop(now) {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      if (now - last < 31) return;               // ~30 кадров в секунду хватает
      const dt = Math.min(0.06, (now - last) / 1000); last = now;
      frame(now / 1000, dt);
    }
    const onResize = () => { fit(); if (still) frame(1, 0); };
    const ro = new ResizeObserver(onResize);
    ro.observe(cv);
    fit();
    if (still) frame(1, 0); else raf = requestAnimationFrame((n) => { last = n; loop(n); });
    return { stop() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); } };
  }

  // ---------- каталог: фон-награда ----------
  function catalog() {
    const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    let test = null;
    if (local) {
      try {
        const p = new URLSearchParams(location.search);
        if (p.has('nycozy')) localStorage.setItem('freasy-nycozy-test', p.get('nycozy') === '0' ? '0' : '1');
        test = localStorage.getItem('freasy-nycozy-test') === '1';
      } catch { /* хранилище недоступно */ }
    }
    const done = window.FreasyNYDone ? FreasyNYDone() : 0, total = (window.FREASY_NY_GAMES || []).length || 10;
    if (!(done >= total || test)) return;
    const KEY = 'freasy-ny27-cozy';
    let st = { on: true, seen: false };
    try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* пусто */ }
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* хранилище недоступно */ } };
    const en = !(window.FreasyI18n && FreasyI18n.lang === 'ru');
    const T = (ru, eng) => (en ? eng : ru);

    const css = document.createElement('style');
    css.textContent = `
    html.ny-cozy, html.ny-cozy body { background: #12080b !important; }
    html.ny-cozy body { background: transparent !important; }
    canvas.ny-cozy-bg { position: fixed; inset: 0; width: 100%; height: 100%; z-index: -1; pointer-events: none; display: block; }
    button.ny-cozy-btn { all: unset; box-sizing: border-box; position: fixed; left: 14px; bottom: 14px; z-index: 9980; display: flex; align-items: center; gap: 7px;
      padding: 9px 14px; border-radius: 999px; font: 800 13px/1 Manrope, system-ui, sans-serif; color: #2b1600; cursor: pointer;
      background: linear-gradient(135deg, #ffcf4a, #ff8a3d); box-shadow: 0 8px 26px #0007; }
    button.ny-cozy-btn.off { color: #f3e8ff; background: #2a1d33e6; border: 1px solid #ffffff2a; }
    button.ny-cozy-btn:hover { filter: brightness(1.08); }
    .ny-cozy-win { position: fixed; inset: 0; z-index: 100012; display: grid; place-items: center; background: #05030acc; padding: 16px; font-family: Manrope, system-ui, sans-serif; }
    .ny-cozy-card { width: min(440px, 100%); text-align: center; color: #fff6e8; background: linear-gradient(180deg, #4a1a24, #22101a); border: 1px solid #ffcf4a66;
      border-radius: 22px; padding: 26px 22px 20px; box-shadow: 0 30px 80px #000c; animation: ny-cozy-pop .5s cubic-bezier(.2,1.4,.4,1); }
    .ny-cozy-card .big { font-size: 50px; line-height: 1; } .ny-cozy-card h2 { margin: 10px 0 6px; font-size: 22px; } .ny-cozy-card p { margin: 0 0 16px; color: #f0d9c4; font-size: 14px; line-height: 1.5; }
    .ny-cozy-card button { all: unset; box-sizing: border-box; display: block; width: 100%; text-align: center; padding: 13px; border-radius: 13px; font-weight: 800; font-size: 15px;
      color: #2b1600; background: linear-gradient(135deg, #ffe27a, #ffb84a); cursor: pointer; }
    @keyframes ny-cozy-pop { from { transform: scale(.7); opacity: 0; } }`;
    document.head.appendChild(css);

    let cv = null, sc = null;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'ny-cozy-btn'; btn.setAttribute('translate', 'no'); btn.dataset.i18nSkip = '';
    const apply = () => {
      if (st.on && !cv) {
        cv = document.createElement('canvas'); cv.className = 'ny-cozy-bg'; cv.setAttribute('aria-hidden', 'true');
        document.body.prepend(cv); document.documentElement.classList.add('ny-cozy');
        sc = scene(cv, { dim: 0.18, maxDpr: 1.25 });
      } else if (!st.on && cv) {
        sc.stop(); cv.remove(); cv = null; document.documentElement.classList.remove('ny-cozy');
      }
      btn.classList.toggle('off', !st.on);
      btn.textContent = st.on ? T('🔥 Уютный фон: вкл', '🔥 Cozy background: on') : T('🔥 Уютный фон: выкл', '🔥 Cozy background: off');
      btn.title = T('Награда за все 10 новогодних квестов', 'Reward for all 10 New Year quests');
    };
    btn.addEventListener('click', () => { st.on = !st.on; save(); apply(); });

    const mount = () => {
      document.body.appendChild(btn); apply();
      if (!st.seen) {
        st.seen = true; save();
        const w = document.createElement('div'); w.className = 'ny-cozy-win'; w.setAttribute('translate', 'no'); w.dataset.i18nSkip = '';
        w.innerHTML = `<div class="ny-cozy-card" role="dialog" aria-modal="true"><div class="big">🏆</div>
          <h2>${T('Все 10 новогодних квестов пройдены!', 'All 10 New Year quests complete!')}</h2>
          <p>${T('Твоя супер-награда — уютный новогодний фон: камин, ёлка, снеговик за окном и праздничный стол. Его можно выключить кнопкой внизу слева.',
            'Your super reward is a cozy New Year background: a fireplace, a tree, a snowman outside and a festive table. Turn it off with the button in the bottom left.')}</p>
          <button type="button">${T('Ура!', 'Hooray!')}</button></div>`;
        const close = () => w.remove();
        w.querySelector('button').addEventListener('click', close);
        w.addEventListener('click', (e) => { if (e.target === w) close(); });
        document.body.appendChild(w);
      }
    };
    if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
  }

  window.FreasyCozy = { scene };
  if (SCRIPT && SCRIPT.hasAttribute('data-catalog')) catalog();
})();
