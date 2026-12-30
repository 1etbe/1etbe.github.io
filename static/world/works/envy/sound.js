// 害怕別人嫉妒的心情 · 聲音（全部用 Web Audio 即時合成，沒有音檔，也都沒有音高，所以之後配什麼歌都不會打架）
//   輪子的隆隆聲、踩在橫桿上的腳步、扇子打開與收起、鏈子、燈轉過來、黑色的光、掃描的刻度、被凍住的話、用頭撞、榔頭、玻璃裂開與整片碎掉、鏡子長回來
//   const snd = createSound(); snd.start()（要在點擊之類的使用者動作裡呼叫一次）；snd.play(event, pan)；snd.roll(速度)
export function createSound(on0 = true) {
  const VOL = 0.55, AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, noise, verb, on = on0, low = 1, rollG = null, rollF = null;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start() {
    if (!AC || !on) return false;
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = VOL * low;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; master.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      verb = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 1.8), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); } verb.buffer = b; const vg = ctx.createGain(); vg.gain.value = 0.3; verb.connect(vg); vg.connect(master);
      // 底：輪子在滾輪上轉的低沉隆隆聲，跟著速度變（roll）
      const s = src(true), lp = filt('lowpass', 210, 0.7), g = ctx.createGain(); g.gain.value = 0.0; s.connect(lp); lp.connect(g); g.connect(master); rollG = g; rollF = lp;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  const src = (loop) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = !!loop; if (loop) s.start(0, Math.random()); return s; };
  const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const pan = (p, wet = 0.5) => { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(master); if (wet) { const w = ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(verb); } return n; };
  // 一段噪音：音色從 f0 滑到 f1；rev＝倒著放（慢慢變大、突然停）
  function hiss(out, t, dur, f0, f1, q, g, att = 0.01, type = 'bandpass', rev = false) {
    const s = src(), b = filt(type, f0, q), e = ctx.createGain(); s.loop = true; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    e.gain.setValueAtTime(0.0001, t); if (rev) { e.gain.exponentialRampToValueAtTime(g, t + dur - 0.012); e.gain.linearRampToValueAtTime(0.0001, t + dur); } else { e.gain.linearRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); } s.connect(b); b.connect(e); e.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return e;
  }
  // 金屬與玻璃的碎響：幾個不成比例的共鳴疊在一起，聽得出材質、聽不出音高
  const metal = (o, t, f, g, d) => { for (const [k, a, e] of [[1, 1, 1], [1.47, 0.7, 0.8], [2.09, 0.55, 0.6], [2.93, 0.35, 0.4]]) hiss(o, t, d * e, f * k, f * k * 0.985, 9, g * a, 0.001); };
  // 每種聲音自己的音量
  const LV = { open: 2.6, close: 2.2, chain: 2.6, pulse: 2.4, ghost: 3, step: 1.5, servo: 2.4, lock: 3.2, scan: 2.6, win: 2.2, pain: 3, say: 3.4, freeze: 3.4, drop: 2.6, butt: 2.8, crack: 3.2, swing: 1.8, hammer: 2.6, shatter: 3, grow: 2.2, land: 2.4 };
  function play(ev, p = 0) {
    if (!ctx || ctx.state !== 'running' || !on) return; const t = ctx.currentTime + 0.01, o = ctx.createGain(); o.gain.value = LV[ev.k] || 1; o.connect(pan(p, 0.6));
    switch (ev.k) {
      case 'step': metal(o, t, rnd(620, 760), 0.05, 0.07); hiss(o, t, 0.09, 190, 90, 1.1, 0.30, 0.002, 'lowpass'); break;
      case 'open': for (let i = 0; i < 26; i++) hiss(o, t + 0.03 + i * 0.021, 0.05, 2400 + i * 130, 3400 + i * 150, 6, 0.07 + 0.002 * i, 0.001); hiss(o, t + 0.1, 0.7, 1800, 7200, 1.2, 0.10, 0.45); break;   // 一片一片的刀刃
      case 'close': for (let i = 0; i < 26; i++) hiss(o, t + i * 0.018, 0.04, 5200 - i * 120, 3600 - i * 80, 6, 0.09, 0.001); hiss(o, t + 0.48, 0.12, 420, 170, 1.4, 0.5, 0.002, 'lowpass'); break;
      case 'chain': for (let i = 0; i < 20; i++) metal(o, t + 1.1 * Math.pow(Math.random(), 0.8), rnd(1700, 3300), 0.05 * rnd(0.4, 1), 0.06); hiss(o, t + 1.05, 0.16, 520, 200, 2, 0.4, 0.002); break;
      case 'pulse': for (let i = 0; i < 9; i++) { const a = t + 0.11 * i * (1 + i * 0.05), g = Math.pow(0.76, i); hiss(o, a, 0.12, 1500 - i * 90, 900 - i * 50, 5, 0.26 * g, 0.003); } break;   // 一面比一面遠的回聲
      case 'ghost': hiss(o, t, 2.4, 160, 520, 3.4, 0.30, 1.5); hiss(o, t + 1.0, 1.1, 2600, 1500, 7, 0.04, 0.4); break;
      case 'servo': hiss(o, t, 0.42, 480, 720, 9, 0.16, 0.05); for (let i = 0; i < 7; i++) hiss(o, t + i * 0.055, 0.018, 2100, 1700, 4, 0.10, 0.001); hiss(o, t + 0.42, 0.07, 700, 350, 2, 0.24, 0.002); break;
      case 'lock': hiss(o, t, 0.5, 2400, 110, 1.3, 0.42, 0.34, 'bandpass', true); hiss(o, t + 0.5, 0.9, 74, 52, 0.9, 0.7, 0.01, 'lowpass'); break;   // 黑色的光打開：聲音被吸進去
      case 'scan': for (let i = 0; i < 74; i++) hiss(o, t + i * 0.064, 0.014, i % 8 ? 3000 : 1700, i % 8 ? 2700 : 1500, 6, i % 8 ? 0.07 : 0.15, 0.001); hiss(o, t, 4.7, 130, 170, 2.2, 0.22, 0.6); break;
      case 'win': hiss(o, t, 1.5, 900, 6800, 0.9, 0.16, 0.9); for (let i = 0; i < 18; i++) hiss(o, t + 0.5 + i * 0.03, 0.05, rnd(4200, 8200), 5200, 8, 0.07, 0.001); break;
      case 'pain': for (let i = 0; i < 5; i++) hiss(o, t + i * 0.17 * rnd(0.8, 1.2), 0.9, rnd(520, 760), rnd(260, 360), 6, 0.13, 0.12); for (let i = 0; i < 5; i++) hiss(o, t + 0.35 + i * 0.12, 0.06, 900, 420, 2, 0.24, 0.002); break;
      case 'say': for (let i = 0; i < 5; i++) { const a = t + i * 0.26, f = [620, 760, 540, 700, 480][i]; hiss(o, a, 0.21, f, f * 0.86, 6, 0.30, 0.03); hiss(o, a, 0.17, f * 2.6, f * 2.2, 6, 0.13, 0.03); } break;
      case 'freeze': for (let i = 0; i < 16; i++) hiss(o, t + i * 0.022, 0.035, rnd(3200, 7200), rnd(2600, 5000), 7, 0.11, 0.001); hiss(o, t + 0.3, 0.2, 900, 500, 3, 0.2, 0.002); break;
      case 'drop': for (let i = 0; i < 5; i++) metal(o, t + i * 0.15 * rnd(0.8, 1.2), rnd(520, 900), 0.12, 0.16); break;
      case 'butt': hiss(o, t, 0.24, 210, 64, 0.8, 1.0, 0.002, 'lowpass'); hiss(o, t, 0.05, 900, 500, 1.5, 0.35, 0.001); metal(o, t + 0.01, 410, 0.06, 0.4); break;
      case 'crack': for (let i = 0; i < 16 + 6 * (ev.n || 1); i++) { const a = t + 0.55 * Math.pow(Math.random(), 1.8); hiss(o, a, rnd(0.012, 0.04), rnd(2400, 8000), rnd(2000, 5200), 5, 0.16 * rnd(0.3, 1), 0.001); } hiss(o, t, 0.2, 5200, 1600, 0.9, 0.30, 0.001); break;
      case 'swing': hiss(o, t + 0.16, 0.2, 500, 1500, 1.4, 0.2, 0.14); break;
      case 'hammer': metal(o, t, 880, 0.24, 0.16); hiss(o, t, 0.14, 260, 90, 0.9, 0.8, 0.001, 'lowpass'); break;
      case 'shatter': hiss(o, t, 0.5, 6200, 1500, 0.6, 0.75, 0.001); hiss(o, t, 0.7, 220, 50, 0.8, 0.8, 0.002, 'lowpass'); for (let i = 0; i < 90; i++) { const a = t + 0.05 + 1.9 * Math.pow(Math.random(), 1.5); metal(o, a, rnd(1900, 5200), 0.07 * rnd(0.25, 1), rnd(0.03, 0.12)); } break;
      case 'grow': hiss(o, t, 1.5, 1300, 6400, 1.0, 0.34, 0, 'bandpass', true); for (let i = 0; i < 24; i++) hiss(o, t + 1.45 * Math.sqrt(Math.random()), 0.03, rnd(3000, 7000), 4200, 7, 0.07, 0.001); break;
      case 'land': hiss(o, t, 0.16, 240, 80, 1, 0.8, 0.002, 'lowpass'); break;
    }
  }
  return {
    start, play, get on() { return on; },
    roll(v) { if (ctx && rollG) { rollG.gain.setTargetAtTime(0.05 * v, ctx.currentTime, 0.2); rollF.frequency.setTargetAtTime(110 + 60 * v, ctx.currentTime, 0.2); } },
    setOn(v) { on = v; if (v) start(); if (ctx) master.gain.setTargetAtTime(v ? VOL * low : 0, ctx.currentTime, 0.05); },
    duck(v) { low = v ? 0.3 : 1; if (ctx && on) master.gain.setTargetAtTime(VOL * low, ctx.currentTime, 0.4); },   // 有歌在播：放小聲
    destroy() { if (ctx) { const c = ctx; ctx = null; master.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => c.close(), 400); } },
  };
}
