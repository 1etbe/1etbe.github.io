// 排隊的人潮 · 聲音（全部用 Web Audio 即時合成，沒有音檔；都是沒有音高的聲音，所以不會和配樂〈平安夜〉打架）
//   咖啡機的機械嗡鳴（底噪）、蒸氣、腳步、理毛與撥頭髮的窸窣、在空氣中飛梭的人聲、杯子、轉盤的棘輪、發射
//   const snd = createSound(); snd.start()（要在點擊之類的使用者動作裡呼叫一次）；snd.play(event, pan)
export function createSound(on0 = true) {
  const VOL = 0.55, AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, noise, verb, humG, on = on0, low = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start() {
    if (!AC || !on) return false;
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = VOL * low;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; master.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      verb = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 0.9), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } verb.buffer = b; const vg = ctx.createGain(); vg.gain.value = 0.22; verb.connect(vg); vg.connect(master);
      // 機械嗡鳴：低頻的噪音，加上馬達一抖一抖的震動
      const s = src(true), lp = filt('lowpass', 210, 0.8), tr = ctx.createGain(), lfo = ctx.createOscillator(), dp = ctx.createGain(); humG = ctx.createGain(); humG.gain.value = 0.05;
      tr.gain.value = 0.7; dp.gain.value = 0.3; lfo.type = 'triangle'; lfo.frequency.value = 23; lfo.connect(dp); dp.connect(tr.gain); lfo.start(); s.connect(lp); lp.connect(tr); tr.connect(humG); humG.connect(master);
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
  const clicks = (out, t, n, gap, f, g) => { for (let i = 0; i < n; i++) hiss(out, t + i * gap * rnd(0.9, 1.1), 0.028, f * rnd(0.85, 1.15), f * 0.7, 5, g, 0.001); };
  let lastStep = 0;
  function play(ev, p = 0) {
    if (!ctx || ctx.state !== 'running' || !on) return; const t = ctx.currentTime + 0.01;
    switch (ev.k) {
      case 'brew': humG.gain.setTargetAtTime(0.17, t, 0.4); humG.gain.setTargetAtTime(0.05, t + 2.2, 0.3); break;
      case 'pour': hiss(pan(p, 0.2), t, 1.4, 900, 2400, 1.4, 0.05, 0.2); break;
      case 'steam': { const o = pan(p, 0.7); hiss(o, t, 1.5, 5200, 2600, 0.5, 0.17, 0.02, 'highpass'); hiss(o, t, 0.5, 1800, 900, 0.9, 0.12, 0.01); hiss(o, t + 0.75, 0.6, 6200, 4200, 0.6, 0.07, 0.02, 'highpass'); break; }
      case 'ratchet': clicks(pan(p), t, 5, 0.07, 2400, 0.09); break;
      case 'clink': { const o = pan(p); hiss(o, t, 0.05, 1500, 900, 3, 0.14, 0.001); hiss(o, t + 0.05, 0.12, 480, 260, 2, 0.1, 0.004); break; }
      case 'disc': { const o = pan(p); clicks(o, t, 13, 0.085, 1500, 0.075); hiss(o, t, 1.25, 260, 380, 1.2, 0.1, 0.15); break; }
      case 'load': { const o = pan(p); hiss(o, t, 0.06, 900, 500, 3, 0.2, 0.001); hiss(o, t + 0.09, 0.09, 420, 200, 2, 0.22, 0.001); break; }
      case 'fire': { const o = pan(p, 1); hiss(o, t, 0.22, 420, 70, 0.8, 0.75, 0.002, 'lowpass'); hiss(o, t, 0.9, 3400, 700, 0.7, 0.2, 0.004); if (o.pan) { o.pan.setValueAtTime(p, t); o.pan.linearRampToValueAtTime(0.9, t + 0.7); } break; }
      case 'step': if (t - lastStep > 0.03) { lastStep = t; hiss(pan(p, 0.25), t, 0.05, rnd(260, 420), 150, 1.4, rnd(0.03, 0.055), 0.004); hiss(pan(p, 0.1), t, 0.022, rnd(1800, 2600), 1400, 2, 0.008, 0.001); } break;
      case 'rustle': { const o = pan(p, 0.25), g = ev.soft ? 0.018 : 0.05; for (let i = 0; i < 5; i++) hiss(o, t + 0.45 + i * rnd(0.22, 0.4), rnd(0.12, 0.26), rnd(4200, 7200), rnd(3000, 5200), 0.9, g * rnd(0.5, 1), 0.05); break; }
      case 'voice': { // 聽不清楚在說什麼的人聲：噪音穿過兩個會動的共鳴（母音），一個音節一個音節，從說的人飛到聽的人
        const o = pan(p, 0.6), hi = Math.sin(ev.seed * 7) > 0 ? 1.25 : 1; if (o.pan && ev.p2 !== undefined) { o.pan.setValueAtTime(p, t); o.pan.linearRampToValueAtTime(ev.p2, t + ev.L); }
        const n = 2 + Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) { const a = t + i * 0.13 * rnd(0.85, 1.25), f = rnd(330, 720) * hi, d = rnd(0.09, 0.16); hiss(o, a, d, f, f * rnd(0.75, 1.3), 7, 0.075, 0.02); hiss(o, a, d, rnd(950, 2100) * hi, rnd(900, 1900), 8, 0.035, 0.02); if (Math.random() < 0.35) hiss(o, a, 0.04, 5200, 4600, 1, 0.012, 0.004); } break; }
    }
  }
  return {
    start, play, get on() { return on; },
    setOn(v) { on = v; if (v) start(); if (ctx) master.gain.setTargetAtTime(v ? VOL * low : 0, ctx.currentTime, 0.05); },
    duck(v) { low = v ? 0.3 : 1; if (ctx && on) master.gain.setTargetAtTime(VOL * low, ctx.currentTime, 0.4); },   // 有歌在播：放小聲
    destroy() { if (ctx) { const c = ctx; ctx = null; master.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => c.close(), 400); } },
  };
}
