'use strict';
// Шахматы FreasyGames: правила и бот. Этот же файл работает и на странице (правила, проверка ходов), и как Web Worker
// (new Worker('engine.js')): там бот думает, не замораживая часы и анимацию.
//
// Доска — 64 клетки, клетка = ряд * 8 + столбец, ряд 0 — восьмая горизонталь (a8 = 0, h1 = 63).
// Фигуры: 1 пешка, 2 конь, 3 слон, 4 ладья, 5 ферзь, 6 король; белые со знаком +, чёрные со знаком −.
// Ход — число: from | to << 6 | превращение << 12 | флаги << 15 (1 — взятие на проходе, 2 — рокировка, 4 — пешка на 2 поля).
function ChessEngine() {
  const MATE = 100000, INF = 1000000, MAXPLY = 96;
  const VAL = [0, 100, 320, 330, 500, 900, 0];

  // ——— Таблицы ходов ———
  const DR = [-1, -1, -1, 0, 0, 1, 1, 1], DC = [-1, 0, 1, -1, 1, -1, 0, 1];
  const DIAG = [0, 2, 5, 7], ORTH = [1, 3, 4, 6], ALL = [0, 1, 2, 3, 4, 5, 6, 7];
  const RAY = [], KN = [], KG = [];
  for (let s = 0; s < 64; s++) {
    const r = s >> 3, c = s & 7;
    KN[s] = []; KG[s] = [];
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) if (r + dr >= 0 && r + dr < 8 && c + dc >= 0 && c + dc < 8) KN[s].push((r + dr) * 8 + c + dc);
    for (let d = 0; d < 8; d++) {
      const ray = [];
      let rr = r + DR[d], cc = c + DC[d];
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { ray.push(rr * 8 + cc); rr += DR[d]; cc += DC[d]; }
      RAY[s * 8 + d] = ray;
      if (ray.length) KG[s].push(ray[0]);
    }
  }
  // права на рокировку: 1 белые короткая, 2 белые длинная, 4 чёрные короткая, 8 чёрные длинная
  const CR = new Array(64).fill(15);
  CR[60] = 12; CR[63] = 14; CR[56] = 13; CR[4] = 3; CR[7] = 11; CR[0] = 7;

  // ——— Зобрист ———
  let seed = 0x2545f491;
  const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
  const ZP = new Int32Array(13 * 64), ZC = new Int32Array(16), ZE = new Int32Array(8);
  for (let i = 0; i < ZP.length; i++) ZP[i] = rnd();
  for (let i = 0; i < 16; i++) ZC[i] = rnd();
  for (let i = 0; i < 8; i++) ZE[i] = rnd();
  const ZS = rnd();

  // ——— Позиция ———
  const b = new Int8Array(64);
  let side = 1, castle = 15, ep = -1, half = 0, hash = 0, sp = 0;
  const kings = [60, 4];   // [белый, чёрный]
  const MAXS = 4096;
  const sMove = new Int32Array(MAXS), sCap = new Int8Array(MAXS), sCastle = new Int8Array(MAXS), sEp = new Int8Array(MAXS), sHalf = new Int16Array(MAXS), sHash = new Int32Array(MAXS);
  const START = [-4, -2, -3, -5, -6, -3, -2, -4, -1, -1, -1, -1, -1, -1, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 4, 2, 3, 5, 6, 3, 2, 4];

  function computeHash() {
    let h = 0;
    for (let s = 0; s < 64; s++) if (b[s]) h ^= ZP[(b[s] + 6) * 64 + s];
    h ^= ZC[castle]; if (ep >= 0) h ^= ZE[ep & 7]; if (side === -1) h ^= ZS;
    return h;
  }
  function reset() {
    for (let s = 0; s < 64; s++) b[s] = START[s];
    side = 1; castle = 15; ep = -1; half = 0; sp = 0; kings[0] = 60; kings[1] = 4;
    hash = computeHash();
  }
  // FEN, только для тестов и картинок
  function setFen(fen) {
    const [rows, s, cs, e, h] = fen.split(' ');
    b.fill(0); let i = 0;
    for (const ch of rows) {
      if (ch === '/') continue;
      if (/\d/.test(ch)) { i += +ch; continue; }
      const t = 'pnbrqk'.indexOf(ch.toLowerCase()) + 1;
      b[i] = ch === ch.toLowerCase() ? -t : t;
      if (t === 6) kings[ch === 'k' ? 1 : 0] = i;
      i++;
    }
    side = s === 'b' ? -1 : 1;
    castle = (cs.includes('K') ? 1 : 0) | (cs.includes('Q') ? 2 : 0) | (cs.includes('k') ? 4 : 0) | (cs.includes('q') ? 8 : 0);
    ep = e && e !== '-' ? (8 - +e[1]) * 8 + e.charCodeAt(0) - 97 : -1;
    half = +h || 0; sp = 0; hash = computeHash();
  }

  function attacked(sq, by) {
    const r = sq >> 3, c = sq & 7;
    if (by === 1) {
      if (r < 7) { if (c > 0 && b[sq + 7] === 1) return true; if (c < 7 && b[sq + 9] === 1) return true; }
    } else if (r > 0) { if (c > 0 && b[sq - 9] === -1) return true; if (c < 7 && b[sq - 7] === -1) return true; }
    const n = 2 * by, k = 6 * by, bi = 3 * by, ro = 4 * by, q = 5 * by;
    for (const t of KN[sq]) if (b[t] === n) return true;
    for (const t of KG[sq]) if (b[t] === k) return true;
    for (const d of DIAG) { for (const t of RAY[sq * 8 + d]) { const p = b[t]; if (p) { if (p === bi || p === q) return true; break; } } }
    for (const d of ORTH) { for (const t of RAY[sq * 8 + d]) { const p = b[t]; if (p) { if (p === ro || p === q) return true; break; } } }
    return false;
  }
  const inCheck = (s) => attacked(kings[s === 1 ? 0 : 1], -s);

  function make(m) {
    const from = m & 63, to = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15;
    const pc = b[from];
    sMove[sp] = m; sCastle[sp] = castle; sEp[sp] = ep; sHalf[sp] = half; sHash[sp] = hash;
    let cap;
    hash ^= ZP[(pc + 6) * 64 + from];
    if (fl & 1) { const cs = to + (side === 1 ? 8 : -8); cap = b[cs]; hash ^= ZP[(cap + 6) * 64 + cs]; b[cs] = 0; }
    else { cap = b[to]; if (cap) hash ^= ZP[(cap + 6) * 64 + to]; }
    sCap[sp] = cap; sp++;
    b[from] = 0;
    const np = pr ? pr * side : pc;
    b[to] = np; hash ^= ZP[(np + 6) * 64 + to];
    if (fl & 2) {
      let rf, rt;
      if (to === 62) { rf = 63; rt = 61; } else if (to === 58) { rf = 56; rt = 59; } else if (to === 6) { rf = 7; rt = 5; } else { rf = 0; rt = 3; }
      const rk = b[rf]; b[rf] = 0; b[rt] = rk; hash ^= ZP[(rk + 6) * 64 + rf] ^ ZP[(rk + 6) * 64 + rt];
    }
    if (pc === 6) kings[0] = to; else if (pc === -6) kings[1] = to;
    if (ep >= 0) hash ^= ZE[ep & 7];
    ep = -1;
    if (fl & 4) { ep = (from + to) >> 1; hash ^= ZE[ep & 7]; }
    hash ^= ZC[castle]; castle &= CR[from] & CR[to]; hash ^= ZC[castle];
    half = pc === 1 || pc === -1 || cap ? 0 : half + 1;
    side = -side; hash ^= ZS;
  }
  function unmake() {
    sp--;
    const m = sMove[sp], from = m & 63, to = (m >> 6) & 63, pr = (m >> 12) & 7, fl = m >> 15;
    side = -side;
    const pc = pr ? side : b[to];
    b[from] = pc;
    if (fl & 1) { b[to] = 0; b[to + (side === 1 ? 8 : -8)] = sCap[sp]; } else b[to] = sCap[sp];
    if (fl & 2) {
      let rf, rt;
      if (to === 62) { rf = 63; rt = 61; } else if (to === 58) { rf = 56; rt = 59; } else if (to === 6) { rf = 7; rt = 5; } else { rf = 0; rt = 3; }
      b[rf] = b[rt]; b[rt] = 0;
    }
    if (pc === 6) kings[0] = from; else if (pc === -6) kings[1] = from;
    castle = sCastle[sp]; ep = sEp[sp]; half = sHalf[sp]; hash = sHash[sp];
  }
  function makeNull() {
    sMove[sp] = 0; sCastle[sp] = castle; sEp[sp] = ep; sHalf[sp] = half; sHash[sp] = hash; sCap[sp] = 0; sp++;
    if (ep >= 0) hash ^= ZE[ep & 7];
    ep = -1; half++; side = -side; hash ^= ZS;
  }
  function unmakeNull() { sp--; side = -side; castle = sCastle[sp]; ep = sEp[sp]; half = sHalf[sp]; hash = sHash[sp]; }

  // ——— Генерация ходов (без проверки на шах своему королю) ———
  const MB = [], SB = [];
  for (let i = 0; i < MAXPLY + 8; i++) { MB.push(new Int32Array(256)); SB.push(new Int32Array(256)); }
  function gen(out, capsOnly) {
    let n = 0;
    const us = side;
    for (let s = 0; s < 64; s++) {
      const p = b[s] * us;
      if (p <= 0) continue;
      if (p === 1) {
        const dir = us === 1 ? -8 : 8, r = s >> 3, c = s & 7, preProm = us === 1 ? 1 : 6, startRow = us === 1 ? 6 : 1;
        const t = s + dir;
        if (b[t] === 0) {
          if (r === preProm) { out[n++] = s | t << 6 | 5 << 12; if (!capsOnly) { out[n++] = s | t << 6 | 2 << 12; out[n++] = s | t << 6 | 4 << 12; out[n++] = s | t << 6 | 3 << 12; } }
          else if (!capsOnly) { out[n++] = s | t << 6; if (r === startRow && b[t + dir] === 0) out[n++] = s | (t + dir) << 6 | 4 << 15; }
        }
        for (let dc = -1; dc <= 1; dc += 2) {
          if (c + dc < 0 || c + dc > 7) continue;
          const x = t + dc;
          if (b[x] * us < 0) {
            if (r === preProm) { out[n++] = s | x << 6 | 5 << 12; if (!capsOnly) { out[n++] = s | x << 6 | 2 << 12; out[n++] = s | x << 6 | 4 << 12; out[n++] = s | x << 6 | 3 << 12; } }
            else out[n++] = s | x << 6;
          } else if (x === ep) out[n++] = s | x << 6 | 1 << 15;
        }
      } else if (p === 2 || p === 6) {
        for (const t of p === 2 ? KN[s] : KG[s]) { const q = b[t] * us; if (q < 0 || (q === 0 && !capsOnly)) out[n++] = s | t << 6; }
        if (p === 6 && !capsOnly) {
          if (us === 1 && s === 60) {
            if (castle & 1 && !b[61] && !b[62] && b[63] === 4 && !attacked(60, -1) && !attacked(61, -1) && !attacked(62, -1)) out[n++] = 60 | 62 << 6 | 2 << 15;
            if (castle & 2 && !b[59] && !b[58] && !b[57] && b[56] === 4 && !attacked(60, -1) && !attacked(59, -1) && !attacked(58, -1)) out[n++] = 60 | 58 << 6 | 2 << 15;
          } else if (us === -1 && s === 4) {
            if (castle & 4 && !b[5] && !b[6] && b[7] === -4 && !attacked(4, 1) && !attacked(5, 1) && !attacked(6, 1)) out[n++] = 4 | 6 << 6 | 2 << 15;
            if (castle & 8 && !b[3] && !b[2] && !b[1] && b[0] === -4 && !attacked(4, 1) && !attacked(3, 1) && !attacked(2, 1)) out[n++] = 4 | 2 << 6 | 2 << 15;
          }
        }
      } else {
        const dirs = p === 3 ? DIAG : p === 4 ? ORTH : ALL;   // слон: диагонали, ладья: прямые, ферзь: все
        for (const d of dirs) {
          for (const t of RAY[s * 8 + d]) {
            const q = b[t] * us;
            if (q > 0) break;
            if (q < 0) { out[n++] = s | t << 6; break; }
            if (!capsOnly) out[n++] = s | t << 6;
          }
        }
      }
    }
    return n;
  }
  function legalMoves() {
    const buf = MB[MAXPLY], n = gen(buf, false), out = [];
    for (let i = 0; i < n; i++) { const m = buf[i]; make(m); if (!inCheck(-side)) out.push(m); unmake(); }
    return out;
  }

  // ——— Оценка (белые +) ———
  const PST = [null,
    [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
  ];
  const KEND = [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50];
  const PHASE = [0, 0, 1, 1, 2, 4, 0];
  const centreDist = (s) => Math.max(3 - (s >> 3), (s >> 3) - 4) + Math.max(3 - (s & 7), (s & 7) - 4);
  function evaluate() {
    let mg = 0, phase = 0, wb = 0, bb = 0, wMat = 0, bMat = 0, wp = 0, bp = 0;
    for (let s = 0; s < 64; s++) {
      const p = b[s]; if (!p) continue;
      if (p > 0) {
        if (p !== 6) { mg += VAL[p] + PST[p][s]; wMat += VAL[p]; }
        phase += PHASE[p]; if (p === 3) wb++; if (p === 1) wp++;
      } else {
        const t = -p, m = s ^ 56;
        if (t !== 6) { mg -= VAL[t] + PST[t][m]; bMat += VAL[t]; }
        phase += PHASE[t]; if (t === 3) bb++; if (t === 1) bp++;
      }
    }
    if (phase > 24) phase = 24;
    const wk = kings[0], bk = kings[1];
    mg += ((PST[6][wk] - PST[6][bk ^ 56]) * phase + (KEND[wk] - KEND[bk ^ 56]) * (24 - phase)) / 24;
    if (wb >= 2) mg += 30; if (bb >= 2) mg -= 30;
    // добивание одинокого короля: загоняем его к краю и подводим своего короля
    const diff = wMat - bMat;
    if (phase <= 8 && Math.abs(diff) >= 400) {
      const loser = diff > 0 ? bk : wk, dist = Math.abs((wk >> 3) - (bk >> 3)) + Math.abs((wk & 7) - (bk & 7));
      const bonus = centreDist(loser) * 12 + (14 - dist) * 5;
      mg += diff > 0 ? bonus : -bonus;
    }
    // без пешек и с малым перевесом выиграть нельзя
    if (!wp && wMat - bMat < 400 && wMat < 1300 && mg > 0) mg /= 8;
    if (!bp && bMat - wMat < 400 && bMat < 1300 && mg < 0) mg /= 8;
    return (mg | 0) * side;
  }

  // ——— Поиск ———
  const TT = 1 << 19, TM = TT - 1;
  const ttKey = new Int32Array(TT), ttMove = new Int32Array(TT), ttScore = new Int32Array(TT), ttDepth = new Int8Array(TT), ttFlag = new Int8Array(TT);
  const killers = new Int32Array(MAXPLY * 2), histT = new Int32Array(64 * 64);
  let nodes = 0, stopAt = 0, stopped = false, qOn = true, maxNodes = 1e9;
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

  function repeated() {
    for (let i = sp - 2, lim = Math.max(0, sp - half); i >= lim; i -= 2) if (sHash[i] === hash) return true;
    return false;
  }
  function nonPawn(s) { for (let i = 0; i < 64; i++) { const p = b[i] * s; if (p > 1 && p < 6) return true; } return false; }
  function scoreMoves(buf, sc, n, ply, ttm) {
    for (let i = 0; i < n; i++) {
      const m = buf[i], to = (m >> 6) & 63, cap = b[to], pr = (m >> 12) & 7;
      let v;
      if (m === ttm) v = 1e8;
      else if (cap) v = 1e7 + VAL[cap < 0 ? -cap : cap] * 10 - VAL[Math.abs(b[m & 63])] / 10;
      else if (m >> 15 & 1) v = 1e7 + 1000;
      else if (pr === 5) v = 9e6;
      else if (m === killers[ply * 2]) v = 8e6;
      else if (m === killers[ply * 2 + 1]) v = 7e6;
      else v = histT[(m & 63) * 64 + to];
      sc[i] = v;
    }
  }
  function pick(buf, sc, n, i) {
    let bi = i;
    for (let j = i + 1; j < n; j++) if (sc[j] > sc[bi]) bi = j;
    if (bi !== i) { const t = buf[i]; buf[i] = buf[bi]; buf[bi] = t; const u = sc[i]; sc[i] = sc[bi]; sc[bi] = u; }
    return buf[i];
  }
  function quiesce(alpha, beta, ply) {
    if ((++nodes & 1023) === 0 && (now() > stopAt || nodes > maxNodes)) stopped = true;
    if (stopped) return 0;
    const stand = evaluate();
    if (!qOn || ply >= MAXPLY) return stand;
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    const buf = MB[ply], sc = SB[ply], n = gen(buf, true);
    scoreMoves(buf, sc, n, ply, 0);
    for (let i = 0; i < n; i++) {
      const m = pick(buf, sc, n, i);
      make(m);
      if (inCheck(-side)) { unmake(); continue; }
      const v = -quiesce(-beta, -alpha, ply + 1);
      unmake();
      if (stopped) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }
  function search(depth, alpha, beta, ply, canNull) {
    if ((++nodes & 1023) === 0 && (now() > stopAt || nodes > maxNodes)) stopped = true;
    if (stopped) return 0;
    if (ply > 0 && (half >= 100 || repeated())) return 0;
    const chk = inCheck(side);
    if (chk) depth++;
    if (depth <= 0 || ply >= MAXPLY - 2) return quiesce(alpha, beta, ply);
    const idx = hash & TM;
    let ttm = 0;
    if (ttKey[idx] === hash) {
      ttm = ttMove[idx];
      if (ply > 0 && ttDepth[idx] >= depth) {
        let v = ttScore[idx];
        if (v > MATE - 1000) v -= ply; else if (v < -MATE + 1000) v += ply;
        const f = ttFlag[idx];
        if (f === 0 || (f === 1 && v >= beta) || (f === 2 && v <= alpha)) return v;
      }
    }
    if (canNull && !chk && depth >= 3 && ply > 0 && beta < MATE - 1000 && nonPawn(side) && evaluate() >= beta) {
      makeNull();
      const v = -search(depth - 3, -beta, -beta + 1, ply + 1, false);
      unmakeNull();
      if (stopped) return 0;
      if (v >= beta) return beta;
    }
    const buf = MB[ply], sc = SB[ply], n = gen(buf, false);
    scoreMoves(buf, sc, n, ply, ttm);
    const a0 = alpha;
    let best = -INF, bestM = 0, legal = 0;
    for (let i = 0; i < n; i++) {
      const m = pick(buf, sc, n, i);
      const quiet = !b[(m >> 6) & 63] && !(m >> 12 & 7) && !(m >> 15 & 1);
      make(m);
      if (inCheck(-side)) { unmake(); continue; }
      legal++;
      let v;
      if (legal === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      else {
        const red = depth >= 3 && legal > 3 && quiet && !chk && !inCheck(side) ? (legal > 10 ? 2 : 1) : 0;
        v = -search(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
        if (v > alpha && !stopped && (red || v < beta)) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
      }
      unmake();
      if (stopped) return 0;
      if (v > best) {
        best = v; bestM = m;
        if (v > alpha) {
          alpha = v;
          if (alpha >= beta) {
            if (quiet) { if (killers[ply * 2] !== m) { killers[ply * 2 + 1] = killers[ply * 2]; killers[ply * 2] = m; } histT[(m & 63) * 64 + ((m >> 6) & 63)] += depth * depth; }
            break;
          }
        }
      }
    }
    if (!legal) return chk ? -MATE + ply : 0;
    let st = best;
    if (st > MATE - 1000) st += ply; else if (st < -MATE + 1000) st -= ply;
    ttKey[idx] = hash; ttMove[idx] = bestM; ttScore[idx] = st; ttDepth[idx] = depth; ttFlag[idx] = best <= a0 ? 2 : best >= beta ? 1 : 0;
    return best;
  }

  // Сила бота по его Эло: глубина, время, «шум» в оценке ходов и редкие зевки на низких уровнях.
  function strength(elo) {
    const e = Math.max(400, Math.min(2200, elo));
    const depth = e < 700 ? 1 : e < 1100 ? 2 : e < 1500 ? 3 : e < 1700 ? 4 : e < 1900 ? 5 : e < 2100 ? 7 : 64;
    return {
      depth,
      time: e < 1900 ? 900 : e < 2100 ? 1600 : 3000,
      noise: Math.max(0, (1800 - e) * 0.28),
      blunder: Math.max(0, (950 - e) / 1500),
      q: e >= 900,
      nodes: e < 1300 ? 30000 : e < 1700 ? 150000 : 1e9,
    };
  }
  // Ход бота. opts: { elo } или { depth, time, noise, blunder, q }; budget — сколько мс можно думать (по часам).
  function think(opts) {
    const o = Object.assign({}, opts.elo ? strength(opts.elo) : {}, opts);
    const moves = legalMoves();
    if (!moves.length) return { move: 0, score: 0, depth: 0 };
    if (moves.length === 1) return { move: moves[0], score: 0, depth: 0 };
    const start = now();
    const time = Math.max(60, Math.min(o.time || 1000, o.budget || Infinity));
    stopAt = start + time; stopped = false; qOn = o.q !== false; nodes = 0; maxNodes = o.nodes || 1e9;
    killers.fill(0); for (let i = 0; i < histT.length; i++) histT[i] >>= 2;
    if (o.blunder && Math.random() < o.blunder) return { move: moves[Math.floor(Math.random() * moves.length)], score: 0, depth: 0, blunder: true };
    const maxD = o.depth || 64, noise = o.noise || 0;
    let bestM = moves[0], bestV = 0, doneD = 0;
    if (noise > 0) {
      // каждый ход оценивается отдельно, потом к оценке прибавляется случайность — так бот ошибается «по-человечески»
      const scores = new Array(moves.length).fill(-INF);
      for (let d = 1; d <= maxD; d++) {
        const cur = new Array(moves.length).fill(-INF);
        let top = -INF;
        for (let i = 0; i < moves.length; i++) {
          make(moves[i]);
          const floor = top - noise * 2 - 1;
          let v = -search(d - 1, -INF, -floor, 1, true);
          unmake();
          if (stopped) break;
          if (v <= floor) v = floor - 1;
          cur[i] = v; if (v > top) top = v;
        }
        if (stopped && d > 1) break;
        for (let i = 0; i < moves.length; i++) if (cur[i] > -INF) scores[i] = cur[i];
        doneD = d;
        if (stopped || now() - start > time * 0.45) break;
      }
      let bv = -INF;
      for (let i = 0; i < moves.length; i++) {
        const mate = scores[i] > MATE - 1000;   // мат в несколько ходов бот не упускает
        const v = scores[i] + (mate ? 0 : (Math.random() + Math.random() - 1) * noise);
        if (v > bv) { bv = v; bestM = moves[i]; bestV = scores[i]; }
      }
      return { move: bestM, score: bestV, depth: doneD, nodes };
    }
    const order = moves.slice();
    for (let d = 1; d <= maxD; d++) {
      let alpha = -INF, iterBest = 0, iterV = -INF;
      for (let i = 0; i < order.length; i++) {
        const m = order[i];
        make(m);
        let v;
        if (i === 0) v = -search(d - 1, -INF, -alpha, 1, true);
        else {
          v = -search(d - 1, -alpha - 1, -alpha, 1, true);
          if (v > alpha && !stopped) v = -search(d - 1, -INF, -alpha, 1, true);
        }
        unmake();
        if (stopped) break;
        if (v > alpha) { alpha = v; iterBest = m; iterV = v; }
      }
      if (iterBest) {
        bestM = iterBest; bestV = iterV;
        const k = order.indexOf(iterBest); order.splice(k, 1); order.unshift(iterBest);
        if (!stopped) doneD = d;
      }
      if (stopped || Math.abs(bestV) > MATE - 1000 || now() - start > time * 0.5) break;
    }
    return { move: bestM, score: bestV, depth: doneD, nodes };
  }

  function load(moves) { reset(); for (const m of moves) make(m); }
  function perft(d) {
    if (!d) return 1;
    const buf = MB[d], n = gen(buf, false);
    let c = 0;
    for (let i = 0; i < n; i++) { make(buf[i]); if (!inCheck(-side)) c += perft(d - 1); unmake(); }
    return c;
  }
  // Ничья из-за нехватки фигур: только короли, король с одной лёгкой фигурой, или слоны одного цвета полей.
  function cannotMate(s) {
    let minors = 0;
    for (let i = 0; i < 64; i++) { const p = b[i] * s; if (p === 1 || p === 4 || p === 5) return false; if (p === 2 || p === 3) minors++; }
    return minors <= 1;
  }
  function insufficient() {
    const pcs = [];
    for (let i = 0; i < 64; i++) if (b[i] && Math.abs(b[i]) !== 6) pcs.push([b[i], i]);
    if (!pcs.length) return true;
    if (pcs.length === 1) return Math.abs(pcs[0][0]) === 2 || Math.abs(pcs[0][0]) === 3;
    if (pcs.every(([p]) => Math.abs(p) === 3)) { const col = (i) => ((i >> 3) + (i & 7)) & 1; return pcs.every(([, i]) => col(i) === col(pcs[0][1])); }
    return false;
  }
  function repetitions() { let n = 1; for (let i = sp - 2, lim = Math.max(0, sp - half); i >= lim; i -= 2) if (sHash[i] === hash) n++; return n; }

  reset();
  return {
    reset, setFen, load, make, unmake, legalMoves, think, strength, perft, evaluate, insufficient, cannotMate, repetitions,
    inCheck: (s) => inCheck(s === undefined ? side : s), attacked,
    get board() { return b; }, get side() { return side; }, get half() { return half; }, get hash() { return hash; }, get ply() { return sp; },
    kingSq: (s) => kings[s === 1 ? 0 : 1],
    from: (m) => m & 63, to: (m) => (m >> 6) & 63, promo: (m) => (m >> 12) & 7, flags: (m) => m >> 15,
  };
}
if (typeof self !== 'undefined' && typeof window === 'undefined' && typeof importScripts === 'function') {
  // внутри Web Worker
  const E = ChessEngine();
  self.onmessage = (e) => {
    const d = e.data;
    E.load(d.moves || []);
    const r = E.think(d.opts || {});
    self.postMessage(Object.assign({ id: d.id }, r));
  };
}
