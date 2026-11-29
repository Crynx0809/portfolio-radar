/* LLM Radar – Startseite „Welt“: drehbarer Globus (Canvas, ohne Zusatz-Bibliothek).
   Länder grün/rot nach ihrem Leitindex, deine Aktien als Punkte am Firmensitz. Tippen auf ein Land → Index, Notenbank,
   deine Werte dort; Tippen auf einen Punkt → Chart & Plan der Aktie. Daten kommen aus app.js (window.RADAR). */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let A = null, GEO = null, IDX = new Map(), cv = null, ctx = null, W = 0, H = 0, DPR = 1, on = false, started = false;
  const st = {lon: 5, lat: 28, k: 1, per: 'd', reg: 'welt', show: 'alle', sel: null, hov: null, hovT: null, links: false};
  let LINKS = [], CORR = null;
  let tween = null, vel = null, lastAct = 0, dirty = true, raf = 0;

  // Firmensitz je Aktie: [Breite, Länge, Land]
  const HQ = {
    AMD: [37.38, -121.96, 'USA'], GOOGL: [37.42, -122.08, 'USA'], AMZN: [47.61, -122.33, 'USA'], APLD: [32.78, -96.80, 'USA'],
    BAC: [35.23, -80.84, 'USA'], FTNT: [37.37, -122.04, 'USA'], MRVL: [39.74, -75.55, 'USA'], 'NOVO-B': [55.76, 12.45, 'DNK'],
    SAP: [49.29, 8.64, 'DEU'], LLY: [39.77, -86.16, 'USA'], ISRG: [37.39, -122.00, 'USA'], XOM: [30.08, -95.42, 'USA'],
    RHM: [51.23, 6.78, 'DEU'], ENR: [48.14, 11.58, 'DEU'], GEV: [42.37, -71.11, 'USA'], NEE: [26.88, -80.05, 'USA'],
    ALV: [48.15, 11.60, 'DEU'], JPM: [40.76, -73.98, 'USA'], V: [37.78, -122.40, 'USA'], COST: [47.53, -122.03, 'USA'],
    WMT: [36.37, -94.21, 'USA'], FCX: [33.45, -112.07, 'USA'], CAT: [32.81, -96.95, 'USA'], DTE: [50.73, 7.10, 'DEU'],
    CCJ: [52.13, -106.67, 'CAN'], AIR: [43.60, 1.44, 'FRA'], 'BRK-B': [41.26, -95.94, 'USA'], RACE: [44.53, 10.86, 'ITA'],
    MELI: [-34.90, -56.16, 'URY'], RKLB: [33.77, -118.19, 'USA'], OKLO: [37.36, -121.97, 'USA'], HIMS: [37.77, -122.42, 'USA'],
    NU: [-23.55, -46.63, 'BRA'], HOOD: [37.45, -122.18, 'USA'], MBG: [48.78, 9.18, 'DEU'], TTD: [34.28, -119.29, 'USA'],
    NOW: [37.38, -121.96, 'USA'], MOH: [33.76, -118.20, 'USA'], NKE: [45.49, -122.80, 'USA'], META: [37.48, -122.15, 'USA'],
    ADBE: [37.33, -121.89, 'USA'], ZS: [37.34, -121.90, 'USA'], NVDA: [37.37, -121.96, 'USA'], INTC: [37.39, -121.96, 'USA'],
    EL: [40.75, -73.97, 'USA'], ZTS: [40.86, -74.42, 'USA'], MRNA: [42.36, -71.09, 'USA'], 1810: [40.00, 116.30, 'CHN'],
    BABA: [30.27, 120.15, 'CHN'], MU: [43.62, -116.20, 'USA'], TEAM: [-33.87, 151.21, 'AUS'], GRAB: [1.35, 103.82, 'SGP'],
    COHR: [40.75, -79.81, 'USA'], DHER: [52.52, 13.40, 'DEU'], CE: [32.85, -96.97, 'USA'], TSM: [24.80, 120.97, 'TWN'],
    CRWD: [30.27, -97.74, 'USA'], VST: [32.86, -96.94, 'USA'],
  };
  const EURO = ['DEU', 'FRA', 'ITA', 'ESP', 'NLD', 'BEL', 'AUT', 'FIN', 'PRT', 'IRL', 'GRC', 'SVK', 'SVN', 'EST', 'LVA', 'LTU', 'HRV', 'LUX'];
  const CB = {USA: ['Fed (US-Notenbank)', /fed|fomc|powell|us-zins|zinsentscheid usa|notenbank usa|pce|cpi|inflation usa|arbeitsmarkt|payroll/i],
    EZB: ['EZB (Euro-Notenbank)', /ezb|ecb|lagarde|euro-inflation|eurozone/i], GBR: ['Bank of England', /boe|bank of england/i],
    CHE: ['SNB', /snb/i], JPN: ['Bank of Japan', /boj|bank of japan|japan/i], CHN: ['PBoC (China)', /china|pboc|peking/i],
    DNK: ['Danmarks Nationalbank (Krone an den Euro gekoppelt, folgt der EZB)', /ezb|ecb/i], CAN: ['Bank of Canada', /bank of canada|boc/i],
    SWE: ['Riksbank', /riksbank/i], NOR: ['Norges Bank', /norges/i], AUS: ['Reserve Bank of Australia', /rba/i], KOR: ['Bank of Korea', /bank of korea/i],
    IND: ['Reserve Bank of India', /rbi/i], BRA: ['Banco Central do Brasil', /brasil|copom/i], TWN: ['Zentralbank Taiwan', /taiwan/i]};
  const REG = {
    welt: {l: 'Welt', lon: 5, lat: 28, k: 1},
    amerika: {l: 'Nordamerika', lon: -96, lat: 40, k: 2.3, iso: ['USA', 'CAN', 'MEX']},
    europa: {l: 'Europa', lon: 11, lat: 50, k: 3.6, iso: ['DEU', 'FRA', 'ITA', 'ESP', 'NLD', 'BEL', 'CHE', 'AUT', 'GBR', 'DNK', 'SWE', 'NOR', 'FIN', 'POL', 'TUR']},
    asien: {l: 'Asien', lon: 112, lat: 25, k: 2.0, iso: ['CHN', 'HKG', 'JPN', 'KOR', 'TWN', 'IND', 'IDN', 'MYS', 'THA', 'SGP', 'AUS', 'NZL', 'SAU', 'ISR']},
    sued: {l: 'Südamerika', lon: -60, lat: -18, k: 2.1, iso: ['BRA', 'ARG', 'CHL', 'MEX', 'URY']},
  };
  const PER = {d: ['Heute', 'chg_1d', .03], w: ['1 Woche', 'chg_1w', .06], m: ['1 Monat', 'chg_1m', .1], ytd: ['Seit Jan.', 'chg_ytd', .25]};
  const SCOL = {zone: '#22c55e', annaeherung: '#f5a524', boden: '#a78bfa', trend: '#5aa7ff', meiden: '#ef4444'};
  let DN = null; try { DN = new Intl.DisplayNames(['de'], {type: 'region'}); } catch (e) { /* ältere Browser */ }
  const cname = (c) => { try { return (c.a && DN && DN.of(c.a)) || c.n; } catch (e) { return c.n; } };
  const flag = (a2) => a2 && a2.length === 2 ? String.fromCodePoint(...[...a2.toUpperCase()].map((ch) => 0x1F1E6 + ch.charCodeAt(0) - 65)) : '';
  const A2 = {HKG: 'HK', SGP: 'SG', URY: 'UY'};
  const pc = (x, d) => x == null || isNaN(x) ? '—' : (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(d == null ? 1 : d).replace('.', ',') + ' %';
  const cls = (x) => x == null ? '' : x >= 0 ? 'up' : 'down';
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

  /* ---------- Farben ---------- */
  const BASE = [38, 44, 58], UP = [34, 197, 94], DOWN = [239, 68, 68];
  function colorOf(v) {
    if (v == null) return 'rgb(31,36,48)';
    const t = Math.max(-1, Math.min(1, v / PER[st.per][2])), a = Math.pow(Math.abs(t), .75) * .92 + .08, c = t >= 0 ? UP : DOWN;
    return `rgb(${BASE.map((b, i) => Math.round(b + (c[i] - b) * a)).join(',')})`;
  }

  /* ---------- Geometrie ---------- */
  function prep(raw) {
    return raw.map((c) => {
      let best = null, bn = -1, minLo = 999, maxLo = -999, minLa = 999, maxLa = -999;
      const polys = c.c.map((poly) => poly.map((ring) => ring.map(([lo, la]) => {
        if (lo < minLo) minLo = lo; if (lo > maxLo) maxLo = lo; if (la < minLa) minLa = la; if (la > maxLa) maxLa = la;
        const l = lo * D2R, f = la * D2R; return [l, Math.cos(f), Math.sin(f), lo, la];
      })));
      polys.forEach((p) => { if (p[0].length > bn) { bn = p[0].length; best = p[0]; } });
      let cx = 0, cy = 0; best.forEach((q) => { cx += q[3]; cy += q[4]; }); cx /= best.length; cy /= best.length;
      const fix = {USA: [-98, 39], CAN: [-100, 56], RUS: [95, 62], FRA: [2.5, 46.5], NOR: [10, 61], CHL: [-71, -33]};
      return {i: c.i, a: c.a || A2[c.i] || '', n: c.n, polys, cen: fix[c.i] || [cx, cy], size: Math.max(maxLo - minLo, maxLa - minLa), bb: [minLo, maxLo, minLa, maxLa]};
    });
  }
  let V = {}; // aktuelle Ansicht
  function view() {
    const desk = W >= 900, panel = st.sel || (st.reg && st.reg !== 'welt') ? (desk ? 400 : 0) : 0, left = desk ? Math.min(500, W * .34) : 0;
    const mopen = !desk && !$('#wPanel').hidden, top = desk ? 70 : mopen ? 150 : 250, bot = desk ? 40 : 96, mobPanel = mopen ? H * .52 - 96 : 0;
    const aw = W - left - panel, ah = H - top - bot - mobPanel;
    const R0 = Math.min(aw * .46, ah * .5);
    V = {R: Math.max(60, R0) * st.k, cx: left + aw / 2, cy: top + ah / 2,
      l0: st.lon * D2R, c0: Math.cos(st.lat * D2R), s0: Math.sin(st.lat * D2R)};
  }
  // orthografische Projektion: [x, y, z] (z > 0 = sichtbare Seite)
  function proj(l, cf, sf) {
    const dl = l - V.l0, cd = Math.cos(dl);
    const z = V.s0 * sf + V.c0 * cf * cd;
    return [V.R * cf * Math.sin(dl), V.R * (V.c0 * sf - V.s0 * cf * cd), z];
  }
  function inv(px, py) {
    const x = px - V.cx, y = V.cy - py, rho = Math.hypot(x, y);
    if (rho > V.R) return null;
    const c = Math.asin(Math.min(1, rho / V.R)), sc = Math.sin(c), cc = Math.cos(c);
    const lat = rho ? Math.asin(cc * V.s0 + y * sc * V.c0 / rho) : st.lat * D2R;
    const lon = V.l0 + Math.atan2(x * sc, rho * V.c0 * cc - y * V.s0 * sc);
    return [((lon * R2D + 540) % 360) - 180, lat * R2D];
  }
  function inRing(ring, lo, la) {
    let ins = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][3], yi = ring[i][4], xj = ring[j][3], yj = ring[j][4];
      if ((yi > la) !== (yj > la) && lo < (xj - xi) * (la - yi) / (yj - yi) + xi) ins = !ins;
    }
    return ins;
  }
  function countryAt(px, py) {
    const g = inv(px, py); if (!g || !GEO) return null;
    const [lo, la] = g;
    return GEO.find((c) => lo >= c.bb[0] - .1 && lo <= c.bb[1] + .1 && la >= c.bb[2] - .1 && la <= c.bb[3] + .1 &&
      c.polys.some((p) => inRing(p[0], lo, la) && !p.slice(1).some((h) => inRing(h, lo, la)))) || null;
  }

  /* ---------- Aktien-Punkte (überlappende Sitze leicht auffächern) ---------- */
  let PTS = [];
  function buildPoints() {
    const rows = (A.stocks || []).filter((r) => HQ[r.ticker]);
    const placed = [];
    PTS = rows.sort((a, b) => (a.group === 'Portfolio' ? 0 : 1) - (b.group === 'Portfolio' ? 0 : 1)).map((r) => {
      let [la, lo] = HQ[r.ticker];
      const near = placed.filter((p) => Math.abs(p[0] - la) < .5 && Math.abs(p[1] - lo) < .6).length;
      if (near) { const a = near * 2.4, d = .32 * Math.sqrt(near); la += d * Math.sin(a); lo += d * Math.cos(a) / Math.cos(la * D2R); }
      placed.push([HQ[r.ticker][0], HQ[r.ticker][1]]);
      const f = la * D2R;
      return {r, iso: HQ[r.ticker][2], l: lo * D2R, cf: Math.cos(f), sf: Math.sin(f), dep: r.group === 'Portfolio'};
    });
  }
  // Gleichlauf der Depotwerte: Korrelation der Tagesrenditen der letzten ~90 Handelstage
  function corr() {
    const dep = (A.stocks || []).filter((r) => r.group === 'Portfolio' && HQ[r.ticker]);
    const ser = dep.map((r) => new Map(((A.prices[r.ticker] || {}).ohlc || []).map((k) => [k[0], k[4]])));
    const days = [...(ser[0] || new Map()).keys()].filter((d) => ser.every((m) => m.has(d))).slice(-91);
    if (days.length < 30) return null;
    const ret = ser.map((m) => days.slice(1).map((d, i) => m.get(d) / m.get(days[i]) - 1));
    const c = (a, b) => { const n = a.length, ma = a.reduce((x, y) => x + y, 0) / n, mb = b.reduce((x, y) => x + y, 0) / n;
      let sab = 0, saa = 0, sbb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
      return sab / Math.sqrt(saa * sbb || 1); };
    const pairs = [];
    for (let i = 0; i < dep.length; i++) for (let j = i + 1; j < dep.length; j++) pairs.push({a: dep[i].ticker, b: dep[j].ticker, c: c(ret[i], ret[j])});
    pairs.sort((x, y) => y.c - x.c);
    return {pairs, avg: pairs.reduce((x, p) => x + p.c, 0) / pairs.length, n: days.length - 1};
  }
  const valOf = (iso) => { const m = IDX.get(iso); return m ? m[PER[st.per][1]] : null; };

  /* ---------- Zeichnen ---------- */
  let STARS = [];
  function resize() {
    if (!cv) return;
    DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    STARS = Array.from({length: Math.round(W * H / 2600)}, () => [rnd() * W, rnd() * H, rnd() * 1.1 + .2, rnd() * .6 + .15]);
    dirty = true;
  }
  function ringPath(ring) {
    let first = true, vis = false;
    for (const q of ring) {
      const p = proj(q[0], q[1], q[2]);
      let x = p[0], y = p[1];
      if (p[2] < 0) { const m = V.R / (Math.hypot(x, y) || 1); x *= m; y *= m; } else vis = true;
      if (first) { ctx.moveTo(V.cx + x, V.cy - y); first = false; } else ctx.lineTo(V.cx + x, V.cy - y);
    }
    ctx.closePath();
    return vis;
  }
  function draw() {
    if (!ctx) return;
    view();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const s of STARS) { ctx.globalAlpha = s[3]; ctx.fillStyle = '#cfd8ff'; ctx.fillRect(s[0], s[1], s[2], s[2]); }
    ctx.globalAlpha = 1;
    const {R, cx, cy} = V;
    // Atmosphäre
    let g = ctx.createRadialGradient(cx, cy, R * .96, cx, cy, R * 1.22);
    g.addColorStop(0, 'rgba(90,150,255,.42)'); g.addColorStop(.35, 'rgba(60,110,230,.14)'); g.addColorStop(1, 'rgba(40,80,200,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.22, 0, 7); ctx.fill();
    // Ozean
    g = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
    g.addColorStop(0, '#16203a'); g.addColorStop(1, '#070a12');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
    // Gradnetz
    ctx.strokeStyle = 'rgba(140,170,255,.07)'; ctx.lineWidth = 1;
    for (let lo = -180; lo < 180; lo += 30) line((t) => [lo, t], -90, 90);
    for (let la = -60; la <= 60; la += 30) line((t) => [t, la], -180, 180);
    // Länder
    if (GEO) {
      for (const c of GEO) {
        ctx.beginPath(); let vis = false;
        for (const p of c.polys) for (const ring of p) vis = ringPath(ring) || vis;
        if (!vis) continue;
        const v = valOf(c.i), sel = st.sel === c.i, hv = st.hov === c.i;
        ctx.fillStyle = colorOf(v); ctx.fill('evenodd');
        if (hv || sel) { ctx.fillStyle = 'rgba(255,255,255,' + (sel ? .14 : .08) + ')'; ctx.fill('evenodd'); }
        ctx.strokeStyle = sel ? 'rgba(255,255,255,.95)' : 'rgba(5,8,14,.75)'; ctx.lineWidth = sel ? 1.6 : .6; ctx.stroke();
      }
    }
    // Glanz
    g = ctx.createRadialGradient(cx - R * .45, cy - R * .5, 0, cx - R * .45, cy - R * .5, R * 1.1);
    g.addColorStop(0, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    // Rand-Schatten (Kugel-Wirkung)
    g = ctx.createRadialGradient(cx, cy, R * .7, cx, cy, R);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    ctx.restore();
    // Fäden: Depotwerte, die sich stark gleich bewegen
    if (st.links && CORR) {
      const P2 = new Map(PTS.map((p) => [p.r.ticker, p]));
      for (const L of CORR.pairs) {
        if (L.c < .45) continue;
        const a = P2.get(L.a), b = P2.get(L.b); if (!a || !b) continue;
        const va = [a.cf * Math.cos(a.l), a.cf * Math.sin(a.l), a.sf], vb = [b.cf * Math.cos(b.l), b.cf * Math.sin(b.l), b.sf];
        const om = Math.acos(Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]))), so = Math.sin(om) || 1, lift = .06 + om * .22;
        ctx.beginPath(); let pen = false;
        for (let k = 0; k <= 40; k++) {
          const t = k / 40, f1 = om ? Math.sin((1 - t) * om) / so : 1 - t, f2 = om ? Math.sin(t * om) / so : t;
          const x = va[0] * f1 + vb[0] * f2, y = va[1] * f1 + vb[1] * f2, z = va[2] * f1 + vb[2] * f2, nn = Math.hypot(x, y, z) || 1;
          const sf = z / nn, cf = Math.hypot(x, y) / nn, l = Math.atan2(y, x), q = proj(l, cf, sf), h = 1 + lift * Math.sin(Math.PI * t);
          if (q[2] > -.15) { const X = V.cx + q[0] * h, Y = V.cy - q[1] * h; pen ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); pen = true; } else pen = false;
        }
        const al = Math.min(.95, (L.c - .35) * 1.6);
        ctx.strokeStyle = L.c >= .7 ? `rgba(255,120,90,${al})` : `rgba(245,176,65,${al})`; ctx.lineWidth = L.c >= .7 ? 2 : 1.2; ctx.stroke();
      }
    }
    // Aktien
    const labels = [], boxes = [];
    for (const p of PTS) {
      if (st.show === 'depot' && !p.dep) { p.sx = null; continue; }
      const q = proj(p.l, p.cf, p.sf);
      if (q[2] < .08) { p.sx = null; continue; }
      const x = cx + q[0], y = cy - q[1], col = SCOL[p.r.status] || '#9aa0b4', rad = (p.dep ? 4.6 : 3) * Math.min(1.5, .85 + st.k * .12);
      p.sx = x; p.sy = y;
      ctx.globalAlpha = Math.min(1, q[2] * 3);
      const gg = ctx.createRadialGradient(x, y, 0, x, y, rad * 3.2); gg.addColorStop(0, col + '88'); gg.addColorStop(1, col + '00');
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(x, y, rad * 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
      if (p.dep) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke(); }
      if (st.hovT === p.r.ticker) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, rad + 3, 0, 7); ctx.stroke(); }
      if (p.dep || st.k >= 2.6 || st.hovT === p.r.ticker) labels.push({p, x, y, rad});
      ctx.globalAlpha = 1;
    }
    ctx.font = '600 10.5px Inter, system-ui, sans-serif'; ctx.textBaseline = 'middle';
    labels.sort((a, b) => (b.p.dep - a.p.dep)).forEach(({p, x, y, rad}) => {
      const t = p.r.ticker, w = ctx.measureText(t).width + 8, bx = x + rad + 4, by = y - 8;
      if (boxes.some((b) => bx < b[0] + b[2] && bx + w > b[0] && by < b[1] + 16 && by + 16 > b[1])) return;
      boxes.push([bx, by, w]);
      ctx.fillStyle = 'rgba(8,11,20,.72)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(bx, by, w, 16, 5) : ctx.rect(bx, by, w, 16); ctx.fill();
      ctx.fillStyle = p.dep ? '#fff' : '#c9cfdd'; ctx.fillText(t, bx + 4, y);
    });
    dirty = false;
  }
  function line(fn, a, b) {
    ctx.beginPath(); let pen = false;
    for (let t = a; t <= b; t += 3) {
      const [lo, la] = fn(t), f = la * D2R, q = proj(lo * D2R, Math.cos(f), Math.sin(f));
      if (q[2] > 0) { pen ? ctx.lineTo(V.cx + q[0], V.cy - q[1]) : ctx.moveTo(V.cx + q[0], V.cy - q[1]); pen = true; } else pen = false;
    }
    ctx.stroke();
  }

  /* ---------- Bewegung ---------- */
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  function flyTo(lon, lat, k, ms) {
    let dl = ((lon - st.lon + 540) % 360) - 180;
    tween = {t0: performance.now(), ms: calm ? 1 : (ms || 1100), f: {lon: st.lon, lat: st.lat, k: st.k}, d: {lon: dl, lat: lat - st.lat, k: k - st.k}};
    vel = null; kick();
  }
  function tick(now) {
    raf = 0; if (!on) return;
    let moving = false;
    if (tween) {
      const t = Math.min(1, (now - tween.t0) / tween.ms), e = ease(t);
      st.lon = tween.f.lon + tween.d.lon * e; st.lat = tween.f.lat + tween.d.lat * e; st.k = tween.f.k + tween.d.k * e;
      if (t >= 1) tween = null; moving = true;
    } else if (vel && !drag) {
      st.lon -= vel[0]; st.lat = Math.max(-75, Math.min(75, st.lat + vel[1])); vel[0] *= .93; vel[1] *= .93;
      if (Math.abs(vel[0]) + Math.abs(vel[1]) < .01) vel = null; moving = true;
    } else if (!calm && !drag && !st.sel && st.reg === 'welt' && now - lastAct > 7000) {
      st.lon += .035; moving = true;
    }
    st.lon = ((st.lon + 540) % 360) - 180;
    if (moving || dirty) draw();
    if (moving || tween || vel || (!calm && !st.sel && st.reg === 'welt')) raf = requestAnimationFrame(tick);
  }
  const kick = () => { dirty = true; if (on && !raf) raf = requestAnimationFrame(tick); };

  /* ---------- Bedienung ---------- */
  let drag = null; const ptrs = new Map();
  function wire() {
    cv.addEventListener('pointerdown', (e) => {
      cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      lastAct = performance.now(); tween = null; vel = null;
      if (ptrs.size === 1) drag = {x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: 0, t: performance.now()};
      else { const [a, b] = [...ptrs.values()]; drag = {pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), k: st.k, moved: 99}; }
    });
    cv.addEventListener('pointermove', (e) => {
      if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
      if (!drag) { hover(e.clientX, e.clientY); return; }
      lastAct = performance.now();
      if (drag.pinch) { const [a, b] = [...ptrs.values()]; if (b) { st.k = Math.max(.85, Math.min(7, drag.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / drag.pinch)); kick(); } return; }
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
      drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0));
      const f = R2D / V.R * .95;
      st.lon -= dx * f; st.lat = Math.max(-75, Math.min(75, st.lat + dy * f));
      vel = [dx * f, dy * f]; kick();
    });
    const up = (e) => {
      ptrs.delete(e.pointerId);
      if (!drag) return;
      const d = drag; drag = null;
      if (d.moved < 6 && !d.pinch && e.type === 'pointerup') click(e.clientX, e.clientY);
      if (d.pinch || d.moved < 6) vel = null;
      kick();
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('pointerleave', () => { if (!drag) { st.hov = null; st.hovT = null; $('#wTip').hidden = true; kick(); } });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); lastAct = performance.now(); tween = null; st.k = Math.max(.85, Math.min(7, st.k * Math.exp(-e.deltaY * .0015))); kick(); }, {passive: false});
    addEventListener('resize', () => { resize(); kick(); });
  }
  function pointAt(x, y) {
    let best = null, bd = 16;
    for (const p of PTS) { if (p.sx == null) continue; const d = Math.hypot(p.sx - x, p.sy - y); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  function hover(x, y) {
    if (!matchMedia('(hover: hover)').matches) return;
    const p = pointAt(x, y), c = p ? null : countryAt(x, y), tip = $('#wTip');
    const nh = c ? c.i : null, nt = p ? p.r.ticker : null;
    if (nh !== st.hov || nt !== st.hovT) { st.hov = nh; st.hovT = nt; kick(); }
    cv.style.cursor = p || c ? 'pointer' : 'grab';
    if (p) {
      const q = A.prices[p.r.ticker] || {};
      tip.innerHTML = `<b>${esc(p.r.ticker)}</b> ${esc(p.r.name)}<br><span class="${cls(q.chg_pct)}">${pc(q.chg_pct)}</span> · ${esc((A.STATUS[p.r.status] || {}).l || '')}${p.dep ? ' · Depot' : ''}`;
    } else if (c) {
      const m = IDX.get(c.i), n = PTS.filter((q) => q.iso === c.i).length;
      tip.innerHTML = `${flag(c.a)} <b>${esc(cname(c))}</b>${m ? `<br>${esc(m.name)} <span class="${cls(valOf(c.i))}">${pc(valOf(c.i))}</span>` : ''}${n ? `<br>${n} deiner Werte` : ''}`;
    } else { tip.hidden = true; return; }
    tip.hidden = false; tip.style.left = Math.min(W - 230, x + 14) + 'px'; tip.style.top = (y + 14) + 'px';
  }
  function click(x, y) {
    const p = pointAt(x, y);
    if (p) { A.openStock(p.r.ticker); return; }
    const c = countryAt(x, y);
    if (c) openCountry(c.i); else if (st.sel) closePanel();
  }

  /* ---------- Panel ---------- */
  function spark(v, w, h) {
    if (!v || v.length < 2) return '';
    const lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1, up = v[v.length - 1] >= v[0];
    const pts = v.map((y, i) => `${(i / (v.length - 1) * w).toFixed(1)},${(h - 2 - (y - lo) / sp * (h - 4)).toFixed(1)}`).join(' ');
    return `<svg viewBox="0 0 ${w} ${h}" class="w-spark"><polyline points="${pts}" fill="none" stroke="${up ? '#22c55e' : '#ef4444'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
  }
  function idxBlock(m) {
    if (!m) return '<p class="w-none">Kein Leitindex hinterlegt.</p>';
    return `<div class="w-idx"><div class="w-idx-h"><b>${esc(m.name)}</b><span>${A.num(m.last, m.last >= 1000 ? 0 : 2)}</span></div>${spark(m.spark, 300, 54)}
      <div class="w-chg">${Object.entries(PER).map(([k, [l, f]]) => `<span class="${k === st.per ? 'on' : ''}"><small>${l}</small><b class="${cls(m[f])}">${pc(m[f])}</b></span>`).join('')}</div></div>`;
  }
  function cbBlock(iso) {
    const key = EURO.includes(iso) ? 'EZB' : iso, cb = CB[key]; if (!cb) return '';
    const today = new Date().toISOString().slice(0, 10);
    const ev = (A.events || []).filter((e) => e.date >= today && (e.ticker === 'Markt' || e.ticker === 'Makro' || !A.stocks.some((r) => r.ticker === e.ticker)) && cb[1].test(e.event)).sort((a, b) => a.date < b.date ? -1 : 1)[0];
    return `<div class="w-cb"><small>Notenbank</small><b>${esc(cb[0])}</b>${ev ? `<span>Nächster Termin: ${esc(new Date(ev.date + 'T12:00').toLocaleDateString('de-DE', {day: 'numeric', month: 'short'}))} – ${esc(ev.event)}</span>` : ''}</div>`;
  }
  function stockRows(list) {
    if (!list.length) return '<p class="w-none">Keine deiner Werte von hier.</p>';
    const O = {zone: 0, annaeherung: 1, boden: 2, trend: 3, meiden: 4};
    return '<ul class="w-stocks">' + list.sort((a, b) => (b.group === 'Portfolio') - (a.group === 'Portfolio') || (O[a.status] ?? 9) - (O[b.status] ?? 9)).map((r) => {
      const q = A.prices[r.ticker] || {}, s = A.STATUS[r.status] || {l: r.status, c: '#9aa0b4'};
      return `<li><button data-t="${esc(r.ticker)}"><span class="w-t"><b>${esc(r.ticker)}</b>${r.group === 'Portfolio' ? '<i>Depot</i>' : ''}<small>${esc(r.name)}</small></span>
        <span class="w-r"><b class="${cls(q.chg_pct)}">${pc(q.chg_pct)}</b><small><em style="--sc:${s.c}">${esc(s.l)}</em> ${esc(A.distText(r))}</small></span></button></li>`;
    }).join('') + '</ul>';
  }
  function openCountry(iso) {
    const EX = {HKG: {i: 'HKG', a: 'HK', n: 'Hongkong', cen: [114.17, 22.3], size: 1}, SGP: {i: 'SGP', a: 'SG', n: 'Singapur', cen: [103.82, 1.35], size: 1}};
    const c = (GEO && GEO.find((x) => x.i === iso)) || EX[iso]; if (!c) return;
    st.sel = iso; st.reg = ''; segOn('#wReg', '');
    const k = Math.max(1.6, Math.min(5.5, 70 / Math.max(6, c.size)));
    flyTo(c.cen[0], c.cen[1], Math.max(st.k, k));
    const m = IDX.get(iso), mine = A.stocks.filter((r) => (HQ[r.ticker] || [])[2] === iso || (iso === 'CHN' && (HQ[r.ticker] || [])[2] === 'HKG'));
    const extra = iso === 'CHN' && IDX.get('HKG') ? '<h4>Hongkong</h4>' + idxBlock(IDX.get('HKG')) : '';
    panel(`<div class="w-ph"><span class="w-flag">${flag(c.a)}</span><div><h3>${esc(cname(c))}</h3><small>${mine.length ? mine.length + ' deiner Werte' : 'Markt-Überblick'}</small></div></div>
      ${idxBlock(m)}${extra}${cbBlock(iso)}<h4>Deine Werte hier</h4>${stockRows(mine)}`);
  }
  function openRegion(key) {
    const R = REG[key]; st.reg = key; st.sel = null; segOn('#wReg', key);
    flyTo(R.lon, R.lat, R.k);
    if (key === 'welt') { closePanel(true); return; }
    const rows = R.iso.map((i) => ({i, m: IDX.get(i), c: GEO && GEO.find((x) => x.i === i)})).filter((x) => x.m);
    const f = PER[st.per][1];
    rows.sort((a, b) => (b.m[f] ?? -9) - (a.m[f] ?? -9));
    const mine = A.stocks.filter((r) => R.iso.includes((HQ[r.ticker] || [])[2]));
    panel(`<div class="w-ph"><span class="w-flag">🌍</span><div><h3>${esc(R.l)}</h3><small>Leitindizes · ${esc(PER[st.per][0])}</small></div></div>
      <ul class="w-ctry">${rows.map((x) => `<li><button data-c="${x.i}"><span>${flag(x.c ? x.c.a : A2[x.i] || '')} ${esc(x.c ? cname(x.c) : x.i === 'HKG' ? 'Hongkong' : x.i === 'SGP' ? 'Singapur' : x.i)}<small>${esc(x.m.name)}</small></span>
        <i class="w-bar ${cls(x.m[f])}" style="--w:${Math.min(100, Math.abs((x.m[f] || 0) / PER[st.per][2]) * 100)}%"></i><b class="${cls(x.m[f])}">${pc(x.m[f])}</b></button></li>`).join('')}</ul>
      <h4>Deine Werte in ${esc(R.l)}</h4>${stockRows(mine)}`, true);
  }
  function panel(html) {
    const p = $('#wPanel');
    p.innerHTML = `<button class="w-x" aria-label="Schließen">✕</button>${html}`;
    p.hidden = false; p.scrollTop = 0; document.body.classList.add('w-open');
    p.querySelector('.w-x').onclick = () => closePanel();
    p.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => A.openStock(b.dataset.t));
    p.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { openCountry(b.dataset.c); });
    if (window.gsap && !calm) window.gsap.fromTo(p, {opacity: 0, y: 20}, {opacity: 1, y: 0, duration: .35, ease: 'power2.out', clearProps: 'transform,opacity'});
    kick();
  }
  function closePanel(keep) {
    $('#wPanel').hidden = true; document.body.classList.remove('w-open');
    if (st.links) { st.links = false; const b = $('#wLinks'); if (b) b.setAttribute('aria-pressed', 'false'); }
    if (st.sel) { st.sel = null; if (!keep) flyTo(st.lon, st.lat, Math.min(st.k, 1.3)); }
    kick();
  }
  const segOn = (sel, v) => document.querySelectorAll(sel + ' button').forEach((b) => b.setAttribute('aria-pressed', String(Object.values(b.dataset)[0] === v)));

  /* ---------- Kopfzeile: das Wichtigste auf einen Blick ---------- */
  function hud() {
    const P = A.prices, dep = A.stocks.filter((r) => r.group === 'Portfolio'), ch = dep.map((r) => [r, (P[r.ticker] || {}).chg_pct]).filter((x) => x[1] != null);
    const avg = ch.length ? ch.reduce((s, x) => s + x[1], 0) / ch.length : null;
    ch.sort((a, b) => b[1] - a[1]);
    const items = ((A.market || {}).items || []), it = (k) => items.find((x) => x.key === k);
    const fg = (A.market || {}).fear_greed, hot = (A.alerts || []).filter((a) => a.level === 'hoch');
    const today = new Date().toISOString().slice(0, 10), ev = (A.events || []).filter((e) => e.date >= today).sort((a, b) => a.date < b.date ? -1 : 1)[0];
    const buy = A.buyable ? A.buyable() : [];
    const near = ((A.watch || {}).watched || []).filter((w) => w.gap_to_stop != null && w.gap_to_stop < .05);
    const card = (c0, ic, l, v, sub, go) => `<button class="w-card ${c0 === 'up' ? 'cu' : c0 === 'down' ? 'cd' : c0 || ''}" ${go ? `data-go="${go}"` : ''}><small>${ic} ${l}</small><b>${v}</b><em>${sub}</em></button>`;
    const mk = ['SPX', 'NDX', 'DAX'].map(it).filter(Boolean);
    $('#wCards').innerHTML =
      card(cls(avg), '💼', [0, 6].includes(new Date().getDay()) ? 'Depot (Freitag)' : 'Depot heute', `<span class="${cls(avg)}">${pc(avg)}</span>`, ch.length ? `${esc(ch[0][0].ticker)} ${pc(ch[0][1])} · ${esc(ch[ch.length - 1][0].ticker)} ${pc(ch[ch.length - 1][1])}` : '—', 'aktien') +
      card('mk', '📈', 'Märkte', mk.map((m) => `<span class="${cls(m.chg_1d)}">${esc(m.key === 'SPX' ? 'S&P' : m.key === 'NDX' ? 'Nasdaq' : m.key)} ${pc(m.chg_1d)}</span>`).join(' '), it('VIX') ? 'VIX ' + A.num(it('VIX').last, 1) : '', 'ausblick') +
      (fg ? card(fg.score < 45 ? 'down' : fg.score > 55 ? 'up' : '', '🌡️', 'Stimmung', fg.score + ' · ' + (fg.score < 25 ? 'Extreme Angst' : fg.score < 45 ? 'Angst' : fg.score <= 55 ? 'Neutral' : fg.score <= 75 ? 'Gier' : 'Extreme Gier'), `vor 1 Woche ${fg.prev_week}`, 'ausblick') : '') +
      card(hot.length || near.length ? 'down' : '', '⚠️', 'Dringend', hot.length ? hot.length + ' Meldung' + (hot.length > 1 ? 'en' : '') : near.length ? near.length + ' nah am Stop' : 'alles ruhig', hot.length ? esc(hot.map((a) => a.ticker).slice(0, 3).join(' · ')) : near.length ? esc(near.map((w) => w.ticker).join(' · ')) : 'keine Stops in Gefahr', 'ausblick') +
      card(buy.length ? 'up' : '', '🟢', 'Heute kaufbar', buy.length || '–', buy.length ? esc(buy.slice(0, 4).join(' · ')) : 'nichts – abwarten', 'aktien') +
      (CORR ? card(CORR.avg >= .55 ? 'down' : CORR.avg < .35 ? 'up' : '', '🧵', 'Gleichlauf Depot', (CORR.avg >= .55 ? 'hoch' : CORR.avg >= .35 ? 'mittel' : 'gering') + ' · ' + A.num(CORR.avg, 2), `${esc(CORR.pairs[0].a)}+${esc(CORR.pairs[0].b)} ${A.num(CORR.pairs[0].c, 2)} · Fäden zeigen`, 'links') : '') +
      (ev ? card('', '📅', 'Nächster Termin', esc(new Date(ev.date + 'T12:00').toLocaleDateString('de-DE', {weekday: 'short', day: 'numeric', month: 'short'})), esc((ev.ticker && ev.ticker !== 'Markt' ? ev.ticker + ': ' : '') + ev.event), 'ausblick') : '');
    $('#wCards').querySelectorAll('[data-go]').forEach((b) => b.onclick = () => { if (b.dataset.go === 'links') { setLinks(true); return; } A.go(b.dataset.go); });
    const h = new Date().getHours();
    $('#wHello').textContent = h < 11 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
    const gen = (A.market || {}).generated_at;
    $('#wSub').textContent = 'Weltbörsen · ' + (st.per === 'd' ? 'letzter Handelstag' : PER[st.per][0]) + (gen ? ' · Stand ' + new Date(gen).toLocaleString('de-DE', {day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit'}) + ' Uhr' : '');
    legend();
  }
  function legend() {
    const s = PER[st.per][2];
    $('#wLeg').innerHTML = `<span>${pc(-s, 0)}</span><i></i><span>${pc(s, 0)}</span><em>${esc(PER[st.per][0])} · Leitindex je Land</em>
      <span class="w-dots">${Object.entries(SCOL).map(([k, c]) => `<b style="--c:${c}">${esc((A.STATUS[k] || {}).l || k)}</b>`).join('')}<b class="dep">Depot</b></span>`;
  }

  function setLinks(v) {
    st.links = v; const b = $('#wLinks'); if (b) b.setAttribute('aria-pressed', String(v));
    if (v && CORR) {
      const top = CORR.pairs.filter((p) => p.c >= .45);
      panel(`<div class="w-ph"><span class="w-flag">🧵</span><div><h3>Gleichlauf im Depot</h3><small>Korrelation der Tagesrenditen · ${CORR.n} Handelstage</small></div></div>
        <p class="w-txt">Je höher der Wert (bis 1), desto mehr bewegen sich zwei Aktien gleich. Viele hohe Werte = <b>Klumpenrisiko</b>: fällt eine, fallen die anderen meist mit. Unter 0,3 streut das Depot gut.</p>
        <div class="w-cb"><small>Durchschnitt aller Paare</small><b>${A.num(CORR.avg, 2)} · ${CORR.avg >= .55 ? 'hoch – wenig Streuung' : CORR.avg >= .35 ? 'mittel' : 'gering – gut gestreut'}</b></div>
        <h4>Stärkste Paare (Fäden auf dem Globus)</h4>
        <ul class="w-pairs">${(top.length ? top : CORR.pairs.slice(0, 5)).slice(0, 10).map((p) => `<li><span><button data-t="${esc(p.a)}">${esc(p.a)}</button> + <button data-t="${esc(p.b)}">${esc(p.b)}</button></span><i style="--w:${Math.max(0, p.c) * 100}%" class="${p.c >= .7 ? 'hi' : ''}"></i><b>${A.num(p.c, 2)}</b></li>`).join('')}</ul>
        <h4>Am wenigsten verbunden</h4>
        <ul class="w-pairs">${CORR.pairs.slice(-3).reverse().map((p) => `<li><span><button data-t="${esc(p.a)}">${esc(p.a)}</button> + <button data-t="${esc(p.b)}">${esc(p.b)}</button></span><i style="--w:${Math.max(0, p.c) * 100}%"></i><b>${A.num(p.c, 2)}</b></li>`).join('')}</ul>`);
      st.reg = 'welt'; segOn('#wReg', ''); flyTo(-40, 38, 1.15);
    } else if (!v && !$('#wPanel').hidden && !st.sel) closePanel(true);
    kick();
  }

  /* ---------- Start ---------- */
  function init() {
    if (started || !A) return; started = true;
    cv = $('#globe'); if (!cv) return; ctx = cv.getContext('2d');
    IDX = new Map((((A.market || {}).world) || []).map((m) => [m.iso, m]));
    buildPoints(); CORR = corr(); resize(); wire(); hud();
    const lb = $('#wLinks'); if (lb) { lb.hidden = !CORR; lb.onclick = () => setLinks(!st.links); }
    document.querySelectorAll('#wPer button').forEach((b) => b.onclick = () => {
      st.per = b.dataset.p; segOn('#wPer', st.per); hud(); kick();
      if (st.sel) openCountry(st.sel); else if (st.reg && st.reg !== 'welt') openRegion(st.reg);
    });
    document.querySelectorAll('#wReg button').forEach((b) => b.onclick = () => openRegion(b.dataset.r));
    document.querySelectorAll('#wShow button').forEach((b) => b.onclick = () => { st.show = b.dataset.s; segOn('#wShow', st.show); kick(); });
    // auf Europa starten, wenn dort Werte sind und der Bildschirm klein ist? – nein: Welt, langsam drehend
    fetch('data/world.json').then((r) => r.json()).then((raw) => { GEO = prep(raw); kick(); }).catch(() => { $('#wSub').textContent = 'Weltkarte konnte nicht geladen werden.'; });
    if (window.gsap && !calm) { const o = {k: .6}; window.gsap.to(o, {k: 1, duration: 1.4, ease: 'power3.out', onUpdate: () => { st.k = o.k; kick(); }}); window.gsap.from('.w-card', {y: -10, opacity: 0, stagger: .05, duration: .4, delay: .2, clearProps: 'all'}); }
    lastAct = performance.now();
    kick();
  }
  window.WORLD = {active: (b) => { on = b; if (b) { if (A) init(); kick(); } else { cancelAnimationFrame(raf); raf = 0; } }};
  const got = () => { A = window.RADAR; if (on) init(); };
  if (window.RADAR) got(); else document.addEventListener('radar:data', got);
  if (document.body.dataset.page === 'welt') window.WORLD.active(true);
})();
