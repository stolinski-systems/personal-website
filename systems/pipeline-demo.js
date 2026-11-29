// Season build demo for systems/season-pipeline.html.
//
// Everything drawn here is synthetic. A made-up 120 m field is generated
// in the browser from a seeded hash when the page loads: no partner data,
// no network, no images. The four stages mirror what the real pipeline
// does with a season (read a half-hour map, filter by quality grade,
// integrate rate x 1,800 s per pixel with no gap filling, then take each
// plot as the mean of the pixels it touches). The numbers are only
// plausible in size; they describe no real field.
(function () {
  'use strict';
  const root = document.getElementById('sp-demo');
  if (!root) return;

  // ---- Field geometry ----------------------------------------------------
  const N = 40;              // 40 x 40 pixels
  const CELL_M = 3;          // 3 m grid, so the field is 120 m across
  const DAYS = 110;
  const HH = 48;             // half hours per day
  const SECONDS = 1800;
  const G_PER_UMOL = 12.011e-6;   // umol CO2 to grams of carbon
  const FOOT_M = 16;         // effective footprint diameter
  const SHOW_HH = 26;        // 13:00, the half hour a scrub shows
  // Days the synthetic delivery scan flags. They add nothing to any total.
  const GAPS = { 23: 'never arrived', 24: 'never arrived', 57: 'arrived empty', 88: 'unreadable, set aside' };

  // Integer hash of four ints to [0, 1). Same inputs, same value, so any
  // half hour of any day can be recomputed without storing it.
  function hash(a, b, c, s) {
    let h = Math.imul(a + 0x9e3779b9 | 0, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab | 0, 0xc2b2ae35);
    h = Math.imul(h ^ (c + 0x27d4eb2f | 0), 0x165667b1) ^ s;
    h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d);
    h ^= h >>> 12; h = Math.imul(h, 0x297a2d39);
    h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  function mulberry32(a) {
    return function () {
      a = a + 0x6d2b79f5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  const rnd = mulberry32(20261129);

  // Smooth spatial pattern. The blobs are wide on purpose: a footprint
  // of ~16 m means neighbouring pixels are never independent.
  const base = new Float32Array(N * N);
  const edge = new Float32Array(N * N);
  const blobs = [];
  for (let k = 0; k < 7; k++) blobs.push({ x: rnd() * N, y: rnd() * N, s: 4 + rnd() * 5, a: (rnd() - 0.45) * 0.7 });
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let v = 1 + 0.004 * (x - N / 2);
      for (const b of blobs) {
        const d2 = (x - b.x) ** 2 + (y - b.y) ** 2;
        v += b.a * Math.exp(-d2 / (2 * b.s * b.s));
      }
      base[y * N + x] = v;
      const e = Math.min(x, y, N - 1 - x, N - 1 - y);
      edge[y * N + x] = e < 4 ? (4 - e) / 4 : 0;
    }
  }

  // Season envelope: the crop grows, peaks, then senesces.
  const env = new Float32Array(DAYS + 1);
  const cloud = new Float32Array(DAYS + 1);
  const windyStart = new Int16Array(DAYS + 1);
  const windyLen = new Int16Array(DAYS + 1);
  const patchX = new Float32Array(DAYS + 1);
  const patchY = new Float32Array(DAYS + 1);
  for (let d = 1; d <= DAYS; d++) {
    const grow = 1 / (1 + Math.exp(-(d - 32) / 8));
    const fade = 1 / (1 + Math.exp((d - 95) / 7));
    env[d] = 0.22 + 0.78 * grow * fade;
    cloud[d] = 0.55 + 0.45 * hash(d, 1, 2, 7);
    windyStart[d] = Math.floor(hash(d, 3, 4, 7) * HH);
    windyLen[d] = hash(d, 5, 6, 7) < 0.45 ? 2 + Math.floor(hash(d, 7, 8, 7) * 7) : 0;
    patchX[d] = hash(d, 9, 1, 7) * N;
    patchY[d] = hash(d, 2, 9, 7) * N;
  }

  // Shape of a day: 0..1 while the sun is up (06:00 to 19:30), -1 at night.
  const dayShape = new Float32Array(HH);
  for (let h = 0; h < HH; h++) {
    const t = (h + 0.5) / 2;
    dayShape[h] = t > 6 && t < 19.5 ? Math.pow(Math.sin(Math.PI * (t - 6) / 13.5), 1.2) : -1;
  }

  // A slow wave that drifts across the field through the day, so each
  // half-hour map has smooth structure the way a real flux map does.
  // Tabulated once per (half hour, pixel); a day just shifts the phase.
  const wave = new Float32Array(HH * N * N);
  for (let h = 0; h < HH; h++) {
    for (let p = 0; p < N * N; p++) {
      const x = p % N, y = (p - x) / N;
      wave[h * N * N + p] = 0.16 * Math.sin(0.33 * x + h * 0.4) * Math.cos(0.27 * y - h * 0.31);
    }
  }
  // Rate in umol m-2 s-1, uptake positive.
  function rate(p, d, h) {
    const s = dayShape[h];
    const r = s > 0 ? 34 * env[d] * cloud[d] * s : -(2.5 + 3.5 * env[d]);
    const w = wave[((h + d * 7) % HH) * N * N + p];
    return r * (base[p] + w) + (hash(p, d, h, 11) - 0.5) * (1.6 + 0.08 * Math.abs(r));
  }
  // Quality grade 0..5, higher is better in this demo. Night (calm air),
  // gusty spells, field edges and a moving patch all lower it.
  function grade(p, d, h) {
    let bad = hash(p, d, h, 23) * 0.55 + edge[p] * 0.3;
    if (dayShape[h] < 0) bad += 0.3;
    const w = h - windyStart[d];
    if (w >= 0 && w < windyLen[d]) bad += 0.35;
    if (h > 14 && h < 32) {
      const x = p % N, y = (p - x) / N;
      bad += 0.25 * Math.exp(-((x - patchX[d]) ** 2 + (y - patchY[d]) ** 2) / 72);
    }
    return 5 - Math.min(5, Math.floor(bad * 6));
  }
  // Mode 0: no filter. Mode 1: standard keeps 2 and up. Mode 2: strict keeps 4 and up.
  const MIN_GRADE = [0, 2, 4];
  const kept = (g, mode) => g >= MIN_GRADE[mode];

  // ---- Plots: 1.5 m x 3 m, laid out at true scale --------------------------
  const plots = [];
  const PW = 1.5 / CELL_M, PH = 3 / CELL_M;
  for (let j = 0; j < 14; j++) {
    for (let i = 0; i < 14; i++) {
      const x = 9.25 + i * 1.5, y = 8.25 + j * 1.5;
      const touch = [];
      for (let cy = Math.floor(y); cy < Math.ceil(y + PH); cy++) {
        for (let cx = Math.floor(x); cx < Math.ceil(x + PW); cx++) touch.push(cy * N + cx);
      }
      plots.push({ x, y, touch });
    }
  }
  const footPlot = plots[6 * 14 + 6];
  const footCx = footPlot.x + PW / 2, footCy = footPlot.y + PH / 2;
  const footR = FOOT_M / 2 / CELL_M;
  const inFoot = plots.filter(pl => Math.hypot(pl.x + PW / 2 - footCx, pl.y + PH / 2 - footCy) <= footR);

  // ---- The season, integrated once at load ---------------------------------
  // cum[mode][d * N*N + p] = g C m-2 through the end of day d. A gap day or a
  // dropped half hour adds nothing: no gap filling, same as the real thing.
  const P = N * N;
  const cum = [0, 1, 2].map(() => new Float32Array((DAYS + 1) * P));
  const keptCum = [0, 1, 2].map(() => new Float64Array(DAYS + 1));
  const tick = performance.now();
  for (let d = 1; d <= DAYS; d++) {
    const o = d * P, prev = (d - 1) * P;
    for (let m = 0; m < 3; m++) keptCum[m][d] = keptCum[m][d - 1];
    if (GAPS[d]) {
      for (let m = 0; m < 3; m++) cum[m].copyWithin(o, prev, prev + P);
      continue;
    }
    for (let p = 0; p < P; p++) {
      let s0 = 0, s1 = 0, s2 = 0, k1 = 0, k2 = 0;
      for (let h = 0; h < HH; h++) {
        const r = rate(p, d, h) * SECONDS;
        const g = grade(p, d, h);
        s0 += r;
        if (g >= 2) { s1 += r; k1++; }
        if (g >= 4) { s2 += r; k2++; }
      }
      cum[0][o + p] = cum[0][prev + p] + s0 * G_PER_UMOL;
      cum[1][o + p] = cum[1][prev + p] + s1 * G_PER_UMOL;
      cum[2][o + p] = cum[2][prev + p] + s2 * G_PER_UMOL;
      keptCum[0][d] += HH; keptCum[1][d] += k1; keptCum[2][d] += k2;
    }
  }
  root.dataset.buildMs = String(Math.round(performance.now() - tick));

  // Field mean and plot mean per day, per mode.
  const fieldMean = [0, 1, 2].map(() => new Float32Array(DAYS + 1));
  const plotMean = [0, 1, 2].map(() => new Float32Array(DAYS + 1));
  for (let m = 0; m < 3; m++) {
    for (let d = 1; d <= DAYS; d++) {
      const o = d * P;
      let s = 0;
      for (let p = 0; p < P; p++) s += cum[m][o + p];
      fieldMean[m][d] = s / P;
      let t = 0;
      for (const pl of plots) t += plotValue(pl, m, d);
      plotMean[m][d] = t / plots.length;
    }
  }
  function plotValue(pl, m, d) {
    const o = d * P;
    let s = 0;
    for (const p of pl.touch) s += cum[m][o + p];
    return s / pl.touch.length;
  }
  // Colour scales are fixed for the whole season, so colours compare across days.
  let cumMax = 0;
  for (let m = 0; m < 3; m++) for (let p = 0; p < P; p++) cumMax = Math.max(cumMax, cum[m][DAYS * P + p]);
  let curveMax = 0, curveMin = 0;
  for (let m = 0; m < 3; m++) {
    curveMax = Math.max(curveMax, fieldMean[m][DAYS], plotMean[m][DAYS]);
    for (let d = 1; d <= DAYS; d++) curveMin = Math.min(curveMin, fieldMean[m][d], plotMean[m][d]);
  }
  curveMax = Math.ceil(curveMax * 1.1 / 100) * 100;
  curveMin = Math.floor(curveMin * 1.3 / 10) * 10;  // the early season can run net negative
  const RATE_MAX = 40, RATE_MIN = -8;

  // ---- Colour ---------------------------------------------------------------
  // Sequential: page background to sky to blue to navy ink. Release at night
  // leans to a muted sand, so the two directions never read as one.
  const STOPS = [[0, [244, 247, 251]], [0.3, [135, 206, 235]], [0.68, [42, 82, 152]], [1, [13, 28, 54]]];
  const SAND = [214, 170, 120];
  const MASK = [211, 217, 226];
  const NOFILE = [227, 232, 240];
  function seq(t) {
    t = Math.max(0, Math.min(1, t));
    for (let i = 1; i < STOPS.length; i++) {
      if (t <= STOPS[i][0]) {
        const [t0, c0] = STOPS[i - 1], [t1, c1] = STOPS[i];
        const u = (t - t0) / (t1 - t0);
        return [c0[0] + (c1[0] - c0[0]) * u, c0[1] + (c1[1] - c0[1]) * u, c0[2] + (c1[2] - c0[2]) * u];
      }
    }
    return STOPS[STOPS.length - 1][1];
  }
  function rateColour(r) {
    if (r >= 0) return seq(r / RATE_MAX);
    const u = Math.min(1, r / RATE_MIN), c = STOPS[0][1];
    return [c[0] + (SAND[0] - c[0]) * u, c[1] + (SAND[1] - c[1]) * u, c[2] + (SAND[2] - c[2]) * u];
  }
  const css = c => 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')';
  const fade = (c, k) => [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k];

  // ---- DOM ------------------------------------------------------------------
  const $ = id => document.getElementById(id);
  const mapWrap = $('sp-mapwrap'), map = $('sp-map'), mctx = map.getContext('2d');
  const curveWrap = $('sp-curvewrap'), curve = $('sp-curve'), cctx = curve.getContext('2d');
  const playBtn = $('sp-play'), playWord = $('sp-play-word'), playIcon = playBtn.querySelector('span');
  const slider = $('sp-slider'), dayOut = $('sp-dayout');
  const say = $('sp-say'), footBtn = $('sp-foot'), footNote = $('sp-footnote');
  const rDay = $('sp-r-day'), rTime = $('sp-r-time'), rKept = $('sp-r-kept'), rKeptL = $('sp-r-kept-label');
  const rTotal = $('sp-r-total'), rTotalL = $('sp-r-total-label');
  const legendBar = $('sp-legend-bar'), legendLo = $('sp-legend-lo'), legendHi = $('sp-legend-hi'), legendMask = $('sp-legend-mask');
  const chips = [...root.querySelectorAll('.sp-chip')];
  const modeBtns = [...root.querySelectorAll('.sp-seg button')];

  const off = document.createElement('canvas');
  off.width = off.height = N;
  const octx = off.getContext('2d');
  const img = octx.createImageData(N, N);

  // Grey ticks under the slider for the gap days.
  const gapsEl = $('sp-gaps');
  for (const d of Object.keys(GAPS)) {
    const t = document.createElement('i');
    t.style.left = ((d - 1) / (DAYS - 1) * 100) + '%';
    t.title = 'Day ' + d + ': ' + GAPS[d];
    gapsEl.append(t);
  }

  const SAY = {
    1: 'Half-hour map. One of 48 a day. Blue is carbon going in while the sun is up. Sand is the field breathing out at night.',
    2: 'Quality filter. Every pixel carries a grade from 0 to 5. Low grades go grey and are left out. Strict leaves out more.',
    3: 'Add up the season. Each pixel adds rate × 1,800 seconds for every half hour it kept. A missing half hour adds nothing.',
    4: 'Join to plots. Each small rectangle is a plot, and it takes the mean of the pixels it touches.'
  };

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = { day: 1, hh: SHOW_HH, stage: 1, filter: 1, foot: false, playing: false, auto: false, touched: false };
  const mode = () => (state.stage === 1 ? 0 : state.filter);
  let rafId = 0, lastT = 0, stepAcc = 0;

  // ---- Drawing --------------------------------------------------------------
  let mapPx = 0, curvePx = 0, dpr = 1;
  function sizeCanvases() {
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    const mw = Math.round(mapWrap.clientWidth), cw = Math.round(curveWrap.clientWidth);
    if (mw && mw !== mapPx) {
      mapPx = mw;
      map.style.height = mw + 'px';
      map.width = Math.round(mw * dpr); map.height = Math.round(mw * dpr);
    }
    if (cw && cw !== curvePx) {
      curvePx = cw;
      const ch = Math.max(170, Math.round(cw * 0.5));
      curve.style.height = ch + 'px';
      curve.width = Math.round(cw * dpr); curve.height = Math.round(ch * dpr);
    }
    draw();
  }

  function drawMap() {
    const W = map.width, cs = W / N, d = state.day, h = state.hh, m = mode();
    const px = img.data;
    const gap = GAPS[d];
    let keptNow = 0;
    if (state.stage <= 2) {
      for (let p = 0; p < P; p++) {
        let c;
        if (gap) c = NOFILE;
        else if (state.stage === 2 && !kept(grade(p, d, h), m)) c = MASK;
        else { c = rateColour(rate(p, d, h)); keptNow++; }
        px[p * 4] = c[0]; px[p * 4 + 1] = c[1]; px[p * 4 + 2] = c[2]; px[p * 4 + 3] = 255;
      }
    } else {
      const o = d * P, k = state.stage === 4 ? 0.72 : 0;
      for (let p = 0; p < P; p++) {
        const c = fade(seq(cum[m][o + p] / cumMax), k);
        px[p * 4] = c[0]; px[p * 4 + 1] = c[1]; px[p * 4 + 2] = c[2]; px[p * 4 + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    mctx.imageSmoothingEnabled = false;
    mctx.clearRect(0, 0, W, W);
    mctx.drawImage(off, 0, 0, N, N, 0, 0, W, W);

    if (gap && state.stage <= 2) {
      label(mctx, 'Day ' + d + ': file ' + gap, W / 2, W / 2, true);
    }

    // Plots: filled with their mean in stage 4, outlined when the
    // footprint overlay is on so you can see how small they are.
    if (state.stage === 4 || state.foot) {
      mctx.lineWidth = Math.max(1, dpr);
      for (const pl of plots) {
        const x = pl.x * cs, y = pl.y * cs, w = PW * cs, hgt = PH * cs;
        if (state.stage === 4) {
          mctx.fillStyle = css(seq(plotValue(pl, m, d) / cumMax));
          mctx.fillRect(x, y, w, hgt);
          mctx.strokeStyle = '#0d1c36';
        } else {
          mctx.strokeStyle = 'rgba(255,255,255,.9)';
        }
        mctx.strokeRect(x, y, w, hgt);
      }
    }

    if (state.foot) {
      const cx = footCx * cs, cy = footCy * cs, r = footR * cs;
      mctx.save();
      mctx.beginPath(); mctx.arc(cx, cy, r, 0, Math.PI * 2);
      mctx.fillStyle = 'rgba(135,206,235,.28)'; mctx.fill();
      mctx.setLineDash([6 * dpr, 4 * dpr]); mctx.lineWidth = 2.5 * dpr; mctx.strokeStyle = '#0d1c36'; mctx.stroke();
      mctx.setLineDash([]);
      mctx.lineWidth = 2.5 * dpr; mctx.strokeStyle = '#0d1c36';
      mctx.fillStyle = '#fff';
      mctx.fillRect(footPlot.x * cs, footPlot.y * cs, PW * cs, PH * cs);
      mctx.strokeRect(footPlot.x * cs, footPlot.y * cs, PW * cs, PH * cs);
      mctx.restore();
      label(mctx, '~16 m sensor footprint', cx, cy - r - 14 * dpr, false);
      label(mctx, 'one plot, 1.5 × 3 m', cx, cy + r + 16 * dpr, false);
    }

    // Scale bar, on its own white pill so it reads over any colour.
    const bar = (30 / CELL_M) * cs;
    mctx.fillStyle = 'rgba(255,255,255,.88)';
    roundRect(mctx, 4 * dpr, W - 34 * dpr, bar + 12 * dpr, 30 * dpr, 8 * dpr); mctx.fill();
    mctx.fillStyle = '#0d1c36';
    mctx.fillRect(10 * dpr, W - 12 * dpr, bar, 3 * dpr);
    mctx.font = 500 + ' ' + Math.round(11 * dpr) + 'px "IBM Plex Mono", monospace';
    mctx.textAlign = 'left'; mctx.textBaseline = 'bottom';
    mctx.fillText('30 m', 10 * dpr, W - 16 * dpr);
    return keptNow;
  }

  function label(ctx, text, x, y, big) {
    ctx.save();
    ctx.font = (big ? 600 : 500) + ' ' + Math.round((big ? 14 : 12) * dpr) + 'px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const w = ctx.measureText(text).width + 16 * dpr, h = (big ? 28 : 22) * dpr;
    const W = ctx.canvas.width;
    x = Math.max(w / 2 + 4 * dpr, Math.min(W - w / 2 - 4 * dpr, x));
    y = Math.max(h / 2 + 4 * dpr, Math.min(W - h / 2 - 4 * dpr, y));
    ctx.fillStyle = 'rgba(13,28,54,.9)';
    roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y + dpr);
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // Season total so far. The line only exists up to the current day: it
  // draws itself as the season plays.
  function series() { return state.stage === 4 ? plotMean : fieldMean; }
  function valueAt(arr, d, frac) {
    if (d <= 0) return 0;
    const a = arr[d - 1] || 0, b = arr[d];
    return a + (b - a) * frac;
  }
  function drawCurve() {
    const W = curve.width, H = curve.height, k = dpr;
    const L = 48 * k, R = 12 * k, T = 22 * k, B = 26 * k;
    const x = day => L + (day / DAYS) * (W - L - R);
    const y = v => H - B - ((v - curveMin) / (curveMax - curveMin)) * (H - T - B);
    cctx.clearRect(0, 0, W, H);
    cctx.font = 500 + ' ' + Math.round(11 * k) + 'px "IBM Plex Mono", monospace';
    cctx.fillStyle = '#5a6880'; cctx.strokeStyle = '#e8edf5'; cctx.lineWidth = k;
    cctx.textBaseline = 'middle'; cctx.textAlign = 'right';
    const step = curveMax > 600 ? 200 : 100;
    for (let v = 0; v <= curveMax; v += step) {
      cctx.strokeStyle = v === 0 ? '#c9d2e0' : '#e8edf5';
      cctx.beginPath(); cctx.moveTo(L, y(v)); cctx.lineTo(W - R, y(v)); cctx.stroke();
      cctx.fillText(String(v), L - 8 * k, y(v));
    }
    cctx.textAlign = 'left'; cctx.textBaseline = 'top';
    cctx.fillText('g C/m², season so far', L, 2 * k);
    cctx.textAlign = 'center';
    for (const d of [1, 30, 60, 90, 110]) cctx.fillText(d === 1 ? 'day 1' : String(d), x(d), H - B + 8 * k);
    // Gap days as grey ticks on the axis.
    cctx.fillStyle = '#9aa6ba';
    for (const d of Object.keys(GAPS)) cctx.fillRect(x(+d) - 1.5 * k, H - B - 7 * k, 3 * k, 7 * k);

    const d = state.day, frac = state.playing && !reduced.matches ? (state.hh + 1) / HH : 1;
    const S = series();
    function line(arr, colour, width, dash) {
      cctx.save();
      cctx.beginPath();
      cctx.moveTo(x(0), y(0));
      for (let i = 1; i < d; i++) cctx.lineTo(x(i), y(arr[i]));
      cctx.lineTo(x(d - 1 + frac), y(valueAt(arr, d, frac)));
      cctx.strokeStyle = colour; cctx.lineWidth = width * k; cctx.lineJoin = 'round';
      if (dash) cctx.setLineDash([5 * k, 4 * k]);
      cctx.stroke();
      cctx.restore();
    }
    // In the filter stages, the unfiltered line stays faintly behind for comparison.
    if (mode() !== 0) line(S[0], '#9aa6ba', 1.5, true);
    line(S[mode()], '#0d1c36', 2.5, false);
    const v = valueAt(S[mode()], d, frac);
    cctx.beginPath(); cctx.arc(x(d - 1 + frac), y(v), 5 * k, 0, Math.PI * 2);
    cctx.fillStyle = '#87ceeb'; cctx.fill(); cctx.lineWidth = 2 * k; cctx.strokeStyle = '#0d1c36'; cctx.stroke();
    return v;
  }

  function hhmm(h) {
    const mins = h * 30;
    return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
  }

  function draw() {
    if (!mapPx || !curvePx) return;
    const keptNow = drawMap();
    const v = drawCurve();
    const d = state.day, m = mode();
    rDay.textContent = d + ' of ' + DAYS;
    dayOut.textContent = 'Day ' + d;
    slider.value = String(d);
    rTime.textContent = state.stage >= 3 ? 'end of day' : hhmm(state.hh);
    if (state.stage === 1) {
      rKeptL.textContent = 'Pixels kept';
      rKept.textContent = GAPS[d] ? 'No file' : 'All (no filter)';
    } else if (state.stage === 2) {
      rKeptL.textContent = 'Kept this half hour';
      rKept.textContent = GAPS[d] ? 'No file' : Math.round(keptNow / P * 100) + '%';
    } else {
      rKeptL.textContent = 'Half hours kept so far';
      rKept.textContent = Math.round(keptCum[m][d] / (d * HH * P) * 100) + '%';
    }
    rTotalL.textContent = state.stage === 4 ? 'Plot mean so far' : 'Field mean so far';
    rTotal.textContent = Math.round(v) + ' g C/m²';
  }

  function setLegend() {
    const rate = state.stage <= 2;
    if (rate) {
      const z = (0 - RATE_MIN) / (RATE_MAX - RATE_MIN) * 100;
      legendBar.style.background = 'linear-gradient(90deg, ' + css(SAND) + ' 0%, ' + css(STOPS[0][1]) + ' ' + z + '%, ' +
        css(seq(0.3)) + ' ' + (z + (100 - z) * 0.3) + '%, ' + css(seq(0.68)) + ' ' + (z + (100 - z) * 0.68) + '%, ' + css(seq(1)) + ' 100%)';
      legendLo.textContent = 'release';
      legendHi.textContent = 'uptake';
    } else {
      legendBar.style.background = 'linear-gradient(90deg, ' + STOPS.map(s => css(s[1]) + ' ' + s[0] * 100 + '%').join(', ') + ')';
      legendLo.textContent = '0';
      legendHi.textContent = Math.round(cumMax) + ' g C/m²';
    }
    legendMask.hidden = state.stage !== 2;
    const stageName = ['', 'half-hour flux map', 'filtered half-hour flux map', 'season total per pixel', 'season total per plot'][state.stage];
    map.setAttribute('aria-label', 'Synthetic ' + stageName + ' of a 120 meter field' + (state.foot ? ', with a 16 meter sensor footprint drawn over a 1.5 by 3 meter plot' : ''));
  }

  // ---- Playback -------------------------------------------------------------
  // Normal: 120 half hours a second, so a day flickers by in 0.4 s and the
  // season in about 45 s. Reduced motion: no flicker, one day per 250 ms,
  // always shown at 13:00, and only when someone presses Play.
  function frame(t) {
    if (!state.playing) return;
    const dt = Math.min(100, t - (lastT || t));
    lastT = t;
    if (reduced.matches) {
      stepAcc += dt;
      if (stepAcc >= 250) { stepAcc = 0; state.hh = SHOW_HH; if (!advanceDay()) return; }
    } else {
      stepAcc += dt * 0.12;
      while (stepAcc >= 1) {
        stepAcc -= 1;
        state.hh++;
        if (state.hh >= HH) { state.hh = 0; if (!advanceDay()) return; }
      }
    }
    draw();
    rafId = requestAnimationFrame(frame);
  }
  function advanceDay() {
    if (state.day >= DAYS) { state.hh = SHOW_HH; pause(); draw(); return false; }
    state.day++;
    return true;
  }
  function play(auto) {
    if (state.playing) return;
    if (state.day >= DAYS) { state.day = 1; state.hh = 0; }
    state.playing = true; state.auto = !!auto;
    playWord.textContent = 'Pause'; playIcon.textContent = '❚❚';
    playBtn.setAttribute('aria-pressed', 'true');
    lastT = 0; stepAcc = 0;
    rafId = requestAnimationFrame(frame);
  }
  function pause() {
    state.playing = false;
    cancelAnimationFrame(rafId);
    playWord.textContent = 'Play'; playIcon.textContent = '▶';
    playBtn.setAttribute('aria-pressed', 'false');
  }

  playBtn.addEventListener('click', () => {
    state.touched = true;
    if (state.playing) { pause(); state.hh = state.stage <= 2 ? state.hh : SHOW_HH; draw(); }
    else play(false);
  });
  slider.addEventListener('input', () => {
    state.touched = true;
    pause();
    state.day = +slider.value;
    state.hh = SHOW_HH;
    draw();
  });
  function setStage(s) {
    state.stage = s;
    chips.forEach(c => c.setAttribute('aria-pressed', String(+c.dataset.stage === s)));
    say.textContent = SAY[s];
    setLegend();
    draw();
  }
  chips.forEach(c => c.addEventListener('click', () => { state.touched = true; setStage(+c.dataset.stage); }));
  modeBtns.forEach(b => b.addEventListener('click', () => {
    state.touched = true;
    state.filter = +b.dataset.mode;
    modeBtns.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    if (state.stage === 1) setStage(2); else draw();
  }));
  footBtn.addEventListener('click', () => {
    state.touched = true;
    state.foot = !state.foot;
    footBtn.setAttribute('aria-pressed', String(state.foot));
    footNote.hidden = !state.foot;
    footNote.textContent = 'One ~16 m footprint covers about ' + inFoot.length + ' of these 1.5 × 3 m plots. Neighbours blur together before they ever reach a pixel, so the sensor cannot tell them apart.';
    setLegend();
    draw();
  });

  // Autoplay once the demo is on screen, unless the visitor prefers reduced
  // motion or has already taken the controls. Pause while it is off screen.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      const on = entries[0].isIntersecting;
      if (on && !state.touched && !reduced.matches && !state.playing && state.day < DAYS) play(true);
      else if (!on && state.playing && state.auto) pause();
    }, { threshold: 0.35 }).observe(root);
  }
  if (reduced.addEventListener) reduced.addEventListener('change', () => { if (reduced.matches && state.auto) pause(); });

  say.textContent = SAY[1];
  setLegend();
  if ('ResizeObserver' in window) {
    new ResizeObserver(sizeCanvases).observe(mapWrap);
    new ResizeObserver(sizeCanvases).observe(curveWrap);
  } else {
    window.addEventListener('resize', sizeCanvases);
  }
  sizeCanvases();
  // Expose the state for the page's own checks; harmless to visitors.
  root.spState = state;
})();
