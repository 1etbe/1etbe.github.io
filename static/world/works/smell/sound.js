// 憤怒的氣味 · 聲音（全部用 Web Audio 即時合成，沒有音檔；這篇沒有配樂，聲音也都沒有音高）
//   地縫的嘶嘶聲（底噪）、吸氣、鐵鏈、撞進鼻腔、冷脹的吱嘎、長刺、遠遠的鼓、裝填、往上爬、沒擊發的喀、悶悶的一口煙、導流、神經的劈啪
//   const snd = createSound(); snd.start()（要在點擊之類的使用者動作裡呼叫一次）；snd.play(event, pan)
export function createSound(on0 = true) {
  const VOL = 0.55, AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, noise, verb, on = on0, low = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start() {
    if (!AC || !on) return false;
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = VOL * low;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; master.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      verb = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 1.6), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); } verb.buffer = b; const vg = ctx.createGain(); vg.gain.value = 0.3; verb.connect(vg); vg.connect(master);
      // 地縫：一直在冒氣，時大時小
      const s = src(true), bp = filt('bandpass', 3600, 0.5), g = ctx.createGain(), lfo = ctx.createOscillator(), dp = ctx.createGain(); g.gain.value = 0.022; lfo.frequency.value = 0.13; dp.gain.value = 0.012; lfo.connect(dp); dp.connect(g.gain); lfo.start(); s.connect(bp); bp.connect(g); g.connect(master);
      const s2 = src(true), lp = filt('lowpass', 130, 0.7), g2 = ctx.createGain(); g2.gain.value = 0.10; s2.connect(lp); lp.connect(g2); g2.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  const src = (loop) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = !!loop; if (loop) s.start(0, Math.random()); return s; };
  const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const pan = (p, wet = 0.5) => { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(master); if (wet) { const w = ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(verb); } return n; };
  // 一段噪音：音色（帶通）從 f0 滑到 f1
  function hiss(out, t, dur, f0, f1, q, g, att = 0.01, type = 'bandpass') {
    const s = src(), b = filt(type, f0, q), e = ctx.createGain(); s.loop = true; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(e); e.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return e;
  }
  // 鐵：同一下敲擊分給幾個互不成比例的共鳴（聽得出是金屬，聽不出是哪個音）
  const clang = (o, t, f, g, dur) => { for (const [k, a] of [[1, 1], [1.483, 0.7], [2.117, 0.55], [2.93, 0.4], [4.31, 0.25]]) hiss(o, t, dur / Math.sqrt(k), f * k, f * k * 0.995, 26, g * a * 2.2, 0.001); };
  function play(ev, p = 0) {
    if (!ctx || ctx.state !== 'running' || !on) return; const t = ctx.currentTime + 0.01, o = pan(p, 0.6);
    switch (ev.k) {
      case 'inhale': hiss(o, t, 1.45, 380, 1500, 0.9, 0.34, 0.9); hiss(o, t + 0.1, 1.3, 900, 3600, 0.8, 0.16, 1.0); break;
      case 'chain': { const n = ev.soft ? 9 : 14; for (let i = 0; i < n; i++) clang(o, t + i * (ev.soft ? 0.1 : 0.032) * rnd(0.6, 1.4), rnd(1500, 2900), (ev.soft ? 0.035 : 0.06) * rnd(0.5, 1), 0.09); break; }
      case 'slam': hiss(o, t, 0.35, 160, 48, 0.8, 0.9, 0.002, 'lowpass'); clang(o, t, 410, 0.2, 0.7); break;
      case 'cold': for (let i = 0; i < 16; i++) { const a = t + (i / 16) * ev.L * rnd(0.85, 1.1); hiss(o, a, rnd(0.05, 0.3), rnd(500, 900), rnd(900, 2100), 14, 0.14 * rnd(0.4, 1), 0.02); hiss(o, a, 0.03, rnd(4200, 7600), 5200, 6, 0.05 * rnd(0.4, 1), 0.001); } hiss(o, t, ev.L, 220, 520, 1.2, 0.10, ev.L * 0.7); break;
      case 'spikes': for (let i = 0; i < 12; i++) hiss(o, t + i * 0.045 * rnd(0.5, 1.5), 0.11, rnd(2600, 5200), rnd(5200, 8200), 9, 0.10 * rnd(0.5, 1), 0.003); break;
      case 'drum': for (const [a, g] of [[0, 1], [0.42, 0.55], [0.84, 0.9], [1.26, 0.5], [1.68, 0.95], [2.1, 0.5], [2.52, 0.8]]) { hiss(o, t + a, 0.42, 105, 58, 1.6, 0.6 * g, 0.004, 'lowpass'); hiss(o, t + a, 0.05, 700, 380, 1, 0.05 * g, 0.001); } break;   // 山洞深處有人在敲（沒有音高的鼓）
      case 'load': hiss(o, t, 1.2, 240, 700, 2, 0.13, 0.5); hiss(o, t + 1.25, 0.1, 620, 260, 2.4, 0.3, 0.001); clang(o, t + 1.25, 620, 0.09, 0.3); break;
      case 'rise': hiss(o, t, 1.9, 300, 1300, 3.5, 0.16, 1.4); break;
      case 'click': hiss(o, t, 0.03, 2600, 1500, 3, 0.4, 0.001); hiss(o, t + 0.07, 0.05, 900, 500, 3, 0.16, 0.001); break;   // 喀一聲，什麼都沒發生
      case 'puff': hiss(o, t, 0.5, 520, 170, 0.9, 0.34, 0.02); hiss(o, t + 0.05, 0.9, 1800, 700, 0.6, 0.07, 0.1); break;
      case 'plop': hiss(o, t, 0.12, 260, 110, 1.5, 0.4, 0.003, 'lowpass'); hiss(o, t + 0.22, 0.08, 240, 120, 1.5, 0.18, 0.003, 'lowpass'); hiss(o, t + 0.1, 0.8, 5200, 3000, 0.7, 0.03, 0.05); break;
      case 'divert': hiss(o, t, 1.5, 1500, 260, 1.6, 0.26, 0.05); hiss(o, t + 0.5, 1.7, 420, 180, 2, 0.2, 0.3); // 接著是神經
      // falls through
      case 'nerve': for (let i = 0; i < 46; i++) hiss(o, t + 0.2 + 3 * Math.pow(Math.random(), 0.8), 0.012, rnd(1800, 6500), 2400, 2, 0.11 * rnd(0.2, 1), 0.0008); break;
    }
  }
  return {
    start, play, get on() { return on; },
    setOn(v) { on = v; if (v) start(); if (ctx) master.gain.setTargetAtTime(v ? VOL * low : 0, ctx.currentTime, 0.05); },
    duck(v) { low = v ? 0.3 : 1; if (ctx && on) master.gain.setTargetAtTime(VOL * low, ctx.currentTime, 0.4); },   // 有歌在播（別件作品的）：放小聲
    destroy() { if (ctx) { const c = ctx; ctx = null; master.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => c.close(), 400); } },
  };
}
