// 瑪西亞斯 · 聲音（全部用 Web Audio 即時合成，沒有音檔）
//   吹：奧洛斯管（雙簧、兩根管：一根旋律、一根持續音）；氣越大，依序加上顆粒感、泛音、破音
//       調性跟著第一部的《John Coltrane - My Favorite Things》：E 小調那段（E 多利安）；吹過極限、∞ 變成 8 之後換成 E 大調那段
//   掃：影印機的掃描聲＋驚笛聲（原文的順序：低頻 → 瞬間像 Pluck 的高頻 → Lead → 混亂震盪 → 抖著 Release）
//   踏：每一階一個音，帶一點諧波失真；調性跟著第三部的《Debussy - Rêverie》：F 大調
//   const snd = createSound();  snd.start()（要在點擊之類的使用者動作裡呼叫）；每幀 snd.update(dt, 氣, 正在吹, 超越極限了嗎)
export function createSound() {
  const AC = window.AudioContext || window.webkitAudioContext, VOL = 0.5;
  let ctx = null, master = null, wet = null, noise = null, on = true, reed = null, nT = 0, deg = 4;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const MINOR = [0, 2, 3, 5, 7, 9, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];   // 從 E 開始：E 多利安（小調那段）、E 大調
  let mode = MINOR;
  const note = (d) => 64 + 12 * Math.floor(d / 7) + mode[((d % 7) + 7) % 7];
  const shape = (k) => { const c = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; c[i] = Math.tanh(x * k + 0.12 * k * x * x) / Math.tanh(k * 1.12); } return c; };

  function start() {
    if (!AC || !on) return false;
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = VOL;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5;
      master.connect(hp); hp.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = Math.floor(ctx.sampleRate * 2.6), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); }
      const verb = ctx.createConvolver(); verb.buffer = b; const vg = ctx.createGain(); vg.gain.value = 0.5; wet = ctx.createGain(); wet.connect(verb); verb.connect(vg); vg.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  const ready = () => ctx && ctx.state === 'running' && on;
  function out(pan = 0, send = 0.5) { const g = ctx.createGain(), w = ctx.createGain(); w.gain.value = send; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); } else g.connect(master); g.connect(w); w.connect(wet); return g; }
  function osc(type, f, t, dur, to) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.connect(to); o.start(t); o.stop(t + dur); return o; }
  function nz(t, dur, to) { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(to); s.start(t, Math.random()); s.stop(t + dur); return s; }
  function flt(type, f, q, to) { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b; }

  // ── 奧洛斯管 ──
  function makeReed() {
    const g = ctx.createGain(); g.gain.value = 0; const o = out(-0.1, 0.55); g.connect(o);
    const lp = flt('lowpass', 1200, 0.8, g), f1 = flt('peaking', 950, 1.6, lp), f2 = flt('peaking', 2100, 2.2, f1); f1.gain.value = 9; f2.gain.value = 6;
    const ws = ctx.createWaveShaper(), curves = [1.2, 2.6, 6, 16].map(shape); ws.curve = curves[0]; ws.connect(f2);
    const pre = ctx.createGain(); pre.gain.value = 0.35; pre.connect(ws);
    const a = ctx.createOscillator(), b = ctx.createOscillator(), dr = ctx.createOscillator(), hi = ctx.createOscillator(), bg = ctx.createGain(), dg = ctx.createGain(), hg = ctx.createGain(), ng = ctx.createGain();
    a.type = 'sawtooth'; b.type = 'square'; dr.type = 'sawtooth'; hi.type = 'triangle'; bg.gain.value = 0.35; dg.gain.value = 0.28; hg.gain.value = 0; ng.gain.value = 0; dr.frequency.value = mtof(52);   // 持續音 E
    a.connect(pre); b.connect(bg); bg.connect(pre); dr.connect(dg); dg.connect(pre); hi.connect(hg); hg.connect(pre);
    const n = ctx.createBufferSource(); n.buffer = noise; n.loop = true; const nb = flt('bandpass', 2400, 1.2, ng); n.connect(nb); ng.connect(g);   // 顆粒：氣聲
    const trem = ctx.createOscillator(), td = ctx.createGain(); trem.type = 'square'; trem.frequency.value = 31; td.gain.value = 0; trem.connect(td); td.connect(g.gain);
    const vib = ctx.createOscillator(), vd = ctx.createGain(); vib.frequency.value = 5.4; vd.gain.value = 9; vib.connect(vd); vd.connect(a.detune); vd.connect(b.detune); vd.connect(hi.detune);
    [a, b, dr, hi, n, trem, vib].forEach((x) => x.start());
    return { g, lp, ws, curves, a, b, dr, hi, hg, ng, td, vd, lvl: -1 };
  }
  function update(dt, breath, blowing, won) {
    const md = won ? MAJOR : MINOR; if (md !== mode) { mode = md; nT = 0; }                                                                    // 換調的瞬間馬上換音，不讓舊調的音拖著
    if (!ready()) return;
    if (!reed) { if (!blowing) return; reed = makeReed(); }
    const t = ctx.currentTime, b = breath, k = blowing ? 1 : 0;
    reed.g.gain.setTargetAtTime(k * (0.06 + 0.02 * b), t, k ? 0.05 : 0.22);
    reed.lp.frequency.setTargetAtTime(900 + 3600 * b * b, t, 0.1); reed.ng.gain.setTargetAtTime(b > 0.4 ? 0.12 * (b - 0.35) : 0, t, 0.1); reed.td.gain.setTargetAtTime(k * (b > 0.44 ? 0.03 : 0), t, 0.1);   // 顆粒感
    reed.hg.gain.setTargetAtTime(b > 0.62 ? 0.5 : 0, t, 0.15);                                                                                // 泛音
    const lv = b > 0.8 ? 3 : b > 0.62 ? 2 : b > 0.44 ? 1 : 0; if (lv !== reed.lvl) { reed.lvl = lv; reed.ws.curve = reed.curves[lv]; }        // 破音
    nT -= dt; if (nT > 0 || !blowing) return;
    const len = [0.14, 0.14, 0.28, 0.28, 0.42, 0.7][Math.floor(Math.random() * 6)]; nT = len * (1.25 - 0.55 * b);
    deg += [-2, -1, -1, 1, 1, 2, 4][Math.floor(Math.random() * 7)]; if (deg > 11) deg = 8; if (deg < 0) deg = 2;
    if (len > 0.2) deg += [0, -1, 0, -1, 0, -1, 1][deg % 7];                                                                                  // 長音落在 E、G（大調是 G♯）、B，調性才聽得出來；短音隨便走
    const f = mtof(note(deg)); if (Math.random() < 0.3) { reed.a.frequency.setValueAtTime(mtof(note(deg + 1)), t); }                             // 裝飾音（調內的上一個音）
    for (const o of [reed.a, reed.b]) o.frequency.setTargetAtTime(f, t, 0.012); reed.b.frequency.setTargetAtTime(f * 1.003, t, 0.012); reed.hi.frequency.setTargetAtTime(f * 3.01, t, 0.02);
    reed.vd.gain.setTargetAtTime(6 + 22 * b, t, 0.1);
  }

  // ── 掃 ＋ 驚笛聲 ──
  function scan(dur = 1.5, p = 0, last = false) {
    if (!ready()) return;
    const t = ctx.currentTime, o = out(0.25, 0.25), g = ctx.createGain(); g.connect(o);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.15, t + 0.12); g.gain.setValueAtTime(0.15, t + dur * 0.85); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const bp = flt('bandpass', 700, 3, g); bp.frequency.linearRampToValueAtTime(last ? 4200 : 1900, t + dur); nz(t, dur, bp);                    // 影印機的光走過去
    const hum = ctx.createGain(); hum.gain.value = 0.16; hum.connect(g); const lp = flt('lowpass', 480, 2, hum); osc('square', 98 + p * 12, t, dur, lp); osc('sawtooth', 147.5, t, dur, lp);
    if (last) { const z = ctx.createGain(); z.gain.value = 0.35; z.connect(g); const f = flt('highpass', 3000, 1, z); const s = nz(t, dur, f); s.playbackRate.setValueAtTime(0.4, t); s.playbackRate.linearRampToValueAtTime(2.2, t + dur); return; }   // 膠卷撕滑開
    const w = out(-0.25, 0.8), e = ctx.createGain(), t0 = t + 0.18; e.connect(w);
    const amp = 0.2 * (1 - p * 0.4); e.gain.setValueAtTime(0.0001, t0); e.gain.linearRampToValueAtTime(amp * 0.7, t0 + 0.16); e.gain.linearRampToValueAtTime(amp * 1.25, t0 + 0.2); e.gain.exponentialRampToValueAtTime(amp * 0.5, t0 + 0.36); e.gain.linearRampToValueAtTime(amp * 0.8, t0 + 0.6);
    for (let i = 0; i < 14; i++) e.gain.linearRampToValueAtTime(amp * 0.8 * (1 - i / 14) * (i % 2 ? 0.25 : 1) + 0.0001, t0 + 1.1 + i * 0.075);      // 抖著…… Release
    const lpw = flt('lowpass', 3200, 1.5, e), ws = ctx.createWaveShaper(); ws.curve = shape(3); ws.connect(lpw); const top = 1180 - 220 * p;
    for (const [ty, m, a] of [['sawtooth', 1, 0.5], ['square', 1.006, 0.3], ['triangle', 2.01, 0.35]]) {
      const v = ctx.createGain(); v.gain.value = a; v.connect(ws); const q = osc(ty, 92 * m, t0, 2.4, v);
      q.frequency.exponentialRampToValueAtTime(130 * m, t0 + 0.17); q.frequency.exponentialRampToValueAtTime(top * 1.9 * m, t0 + 0.2); q.frequency.exponentialRampToValueAtTime(top * m, t0 + 0.38);
      for (let i = 0; i < 9; i++) q.frequency.linearRampToValueAtTime(top * m * (1 + (Math.random() - 0.5) * 0.3), t0 + 0.62 + i * 0.055);           // 混亂震盪
      q.frequency.exponentialRampToValueAtTime(top * m * 0.55, t0 + 2.3);
    }
  }

  // ── 階梯 ──
  function step(i) {
    if (!ready()) return;
    const P = [0, 2, 4, 7, 9], d5 = Math.round(i * 0.625), f = mtof(53 + 12 * Math.floor(d5 / 5) + P[d5 % 5]), t = ctx.currentTime;   // F 大調五聲音階（F G A C D），一階一階往上，第一階和最後一階都是 F
    const o = out(Math.sin(i * 0.7) * 0.4, 1), e = ctx.createGain(), ws = ctx.createWaveShaper(); ws.curve = shape(1.2 + i * 0.08); ws.connect(e); e.connect(o);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.2 * (1 - i * 0.012), t + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    [[1, 0.7], [2, 0.26], [3.005, 0.12], [4.01, 0.05]].forEach(([m, a]) => { const g = ctx.createGain(); g.gain.value = a; g.connect(ws); osc('sine', f * m, t, 2.5, g); });
    const d = ctx.createGain(); d.gain.setValueAtTime(0.02, t); d.gain.exponentialRampToValueAtTime(0.0001, t + 0.7); d.connect(o); nz(t, 0.8, flt('highpass', 6500, 1, d));   // 鑽石塵
  }
  function tone(f, dur, amp, type = 'sine', pan = 0) { if (!ready()) return; const t = ctx.currentTime, o = out(pan, 1), e = ctx.createGain(); e.connect(o); e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(amp * 2.2, t + 0.03); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); const q = osc(type, f, t, dur, e), v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 6; vg.gain.value = f * 0.008; v.connect(vg); vg.connect(q.frequency); v.start(t); v.stop(t + dur); }
  // 超越極限：E 大三和弦（從小調亮起來）
  const peak = () => [64, 71, 76, 80, 83].forEach((m, i) => setTimeout(() => tone(mtof(m), 2.6, 0.05, i ? 'triangle' : 'sawtooth', (i - 2) * 0.2), i * 60));
  const last = () => tone(mtof(84), 2.8, 0.05);                    // 最後一口笛聲：清脆 如新生嬰兒般脆弱
  const glasses = () => { tone(2637, 0.5, 0.03); setTimeout(() => tone(3520, 0.7, 0.025), 70); };
  function whoosh(dur, f0, f1, amp) { if (!ready()) return; const t = ctx.currentTime, o = out(0, 0.8), g = ctx.createGain(); g.connect(o); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(amp * 1.8, t + dur * 0.4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); const b = flt('bandpass', f0, 1.4, g); b.frequency.exponentialRampToValueAtTime(f1, t + dur); nz(t, dur, b); }
  const drop = () => { whoosh(0.9, 900, 160, 0.09); if (ready()) { const t = ctx.currentTime + 0.45, o = out(0, 0.3), e = ctx.createGain(); e.connect(o); e.gain.setValueAtTime(0.16, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.35); const q = osc('sine', 120, t, 0.4, e); q.frequency.exponentialRampToValueAtTime(46, t + 0.3); } };   // 濕潤毛皮掉到地上

  function event(e) {
    if (e.k === 'scan') scan(e.dur, e.p, e.last); else if (e.k === 'step') step(e.i); else if (e.k === 'peak') peak(); else if (e.k === 'last') last();
    else if (e.k === 'glasses') glasses(); else if (e.k === 'suit') whoosh(2.6, 300, 2600, 0.06); else if (e.k === 'morph') whoosh(4.5, 400, 5200, 0.05); else if (e.k === 'drop') drop();
  }
  function setOn(v) { on = v; if (v) start(); if (ctx) master.gain.setTargetAtTime(v ? VOL : 0, ctx.currentTime, 0.05); }
  function destroy() { if (ctx) { ctx.close().catch(() => {}); ctx = null; reed = null; } }
  return { start, update, event, setOn, get on() { return on; }, destroy };
}
