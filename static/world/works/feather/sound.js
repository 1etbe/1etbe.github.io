// 自由落體 鵝毛 · 聲音（全部用 Web Audio 即時合成，沒有音檔）
//   「鵝毛」這一段跟著它的配樂《Nujabes - Kumomi》：降 D 大調（SongBPM 標 C♯／D♭ major、93 BPM）。
//     有音高的只有：鋼琴鍵（自己寫的一小段，頭尾都落在主音降 D）、羽根空心的共鳴（降 D 與五度降 A）、蜘蛛絲的撥弦（降 D、降 A）。全部從 KEY 算出來。
//   「落地」這一段的配樂《BLU-SWING - FALLIN'》查不到調，所以這一段的聲音全部沒有音高（風、羽絮、切開空氣、縫線、翻書、沙、水氣），不會和歌打架。
//   const snd = createSound(); snd.start()（要在點擊之類的使用者動作裡呼叫一次）；snd.play(event, pan)
export const KEY = 34.648;   // 主音：降 D1
export function createSound(on0 = true) {
  const VOL = 0.6, AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, noise, verb, air, on = on0, low = 1;
  const rnd = (a, b) => a + Math.random() * (b - a), semi = (n) => KEY * 2 ** (n / 12);
  function start() {
    if (!AC || !on) return false;
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = VOL * low;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4; master.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // 開闊的殘響：很長、很軟
      verb = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 3.2), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / n; l += ((Math.random() * 2 - 1) - l) * (0.55 - 0.4 * t); q[i] = l * Math.pow(1 - t, 2.6) * Math.min(1, i / 900); } } verb.buffer = b; const vg = ctx.createGain(); vg.gain.value = 0.55; verb.connect(vg); vg.connect(master);
      // 底：高處的空氣
      const s = src(true), lp = filt('bandpass', 340, 0.45), g = ctx.createGain(), lfo = ctx.createOscillator(), dp = ctx.createGain(); g.gain.value = 0.030; lfo.frequency.value = 0.13; dp.gain.value = 0.014; lfo.connect(dp); dp.connect(g.gain); lfo.start(); s.connect(lp); lp.connect(g); g.connect(master); air = lp;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  const src = (loop) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = !!loop; if (loop) s.start(0, Math.random()); return s; };
  const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const pan = (p, wet) => { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(master); const w = ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(verb); return n; };
  // 一段噪音：音色從 f0 滑到 f1；att 起音
  function hiss(out, t, dur, f0, f1, q, g, att = 0.01, type = 'bandpass') {
    const s = src(), b = filt(type, f0, q), e = ctx.createGain(); s.loop = true; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(e); e.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone(out, t, f, g, att, dur, type = 'sine') { const o = ctx.createOscillator(), e = ctx.createGain(); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(e); e.connect(out); o.start(t); o.stop(t + dur + 0.05); }
  // 軟軟的鋼琴：幾個泛音，越高的越快消失，加一點琴槌碰到絃的悶聲
  function piano(out, t, n, g, L) { const f = semi(n); for (const [m, a, d] of [[1, 0.50, 1], [2.001, 0.22, 0.62], [3.004, 0.10, 0.42], [4.01, 0.055, 0.30], [5.02, 0.024, 0.2]]) { tone(out, t, f * m, 0.20 * a * g, 0.006, L * d); if (m < 3) tone(out, t, f * m * 1.0009, 0.10 * a * g, 0.008, L * d * 0.9); } hiss(out, t, 0.06, 520, 260, 1.2, 0.05 * g, 0.002, 'lowpass'); }
  // 每種聲音自己的音量（量過：最響的 0.1 秒，底噪約 0.004、小東西約 0.01–0.02、鋼琴約 0.035、起風約 0.03）
  const LV = { leave: 2, hollow: 1.5, flutter: 3, pull: 2.5, lift: 2.5, sign: 5, tear: 6, air: 3.5, leap: 6, silk: 1.2, snap: 3, man: 2, grab: 3, fall: 2, thud: 9, motes: 5, glide: 2, pass: 1.6, cut: 2, butter: 2.6, sew: 6, pages: 5, touch: 6, slide: 1.6, rise: 1.8, settle: 2.6, force: 4, wet: 4, gust: 1.5, blow: 1.6, sand: 8, book: 5 };
  function play(ev, p = 0) {
    if (!ctx || ctx.state !== 'running' || !on) return; const t = ctx.currentTime + 0.01, dry = ['thud', 'sand', 'sew', 'sign'].includes(ev.k), o = ctx.createGain(); o.gain.value = LV[ev.k] || 1; o.connect(pan(p, dry ? 0.15 : 0.5)); const g = ev.g ?? 1, L = ev.L ?? 2;
    switch (ev.k) {
      case 'leave': hiss(o, t, 1.8, 900, 380, 0.8, 0.10, 0.6); break;                                                       // 離開塔頂
      // 空心的羽根：風吹過管口的共鳴（窄的噪音＋很輕的純音），主音和五度
      case 'hollow': for (const [n, a] of [[36, 1], [43, 0.55], [48, 0.4]]) { const s = src(), b = filt('bandpass', semi(n), 38), e = ctx.createGain(); s.loop = true; e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(0.9 * a, t + L * 0.35); e.gain.linearRampToValueAtTime(0.0001, t + L); s.connect(b); b.connect(e); e.connect(o); s.start(t); s.stop(t + L + 0.1); tone(o, t, semi(n), 0.014 * a, L * 0.4, L); } break;
      case 'flutter': for (let i = 0; i < L * 21; i++) { const a = t + i / 21 * rnd(0.97, 1.03), q = Math.sin(Math.PI * Math.min(1, i / (L * 21))); hiss(o, a, 0.05, rnd(1100, 2300), rnd(700, 1200), 1.1, 0.085 * g * q * rnd(0.5, 1), 0.012); } hiss(o, t, L, 700, 1000, 0.7, 0.06 * g, L * 0.4); break;   // 羽絮流甩
      case 'pull': hiss(o, t, 1.6, 170, 90, 0.8, 0.22, 0.7, 'lowpass'); break;
      case 'lift': hiss(o, t, 2.0, 420, 1300, 0.9, 0.08, 1.1); break;
      case 'sign': for (const [a, d, f] of [[0, 0.16, 2600], [0.18, 0.1, 3200], [0.3, 0.26, 2300], [0.58, 0.07, 3400]]) hiss(o, t + a, d, f, f * 0.7, 2.2, 0.075, d * 0.3); hiss(o, t + 0.72, 0.16, 210, 90, 0.9, 0.34, 0.004, 'lowpass'); hiss(o, t + 0.72, 0.05, 1200, 600, 1, 0.05, 0.002); break;   // 筆尖、蓋章
      case 'tear': for (let i = 0; i < 14; i++) hiss(o, t + i * 0.022, 0.03, rnd(2200, 4200), 1800, 1.5, 0.075 * rnd(0.4, 1), 0.002); break;
      case 'air': for (let i = 0; i < 70; i++) { const f = rnd(1500, 4200); hiss(o, t + L * Math.random(), 0.05, f, f * 1.35, 9, 0.06 * rnd(0.2, 1), 0.008); } hiss(o, t, L, 620, 900, 0.7, 0.045, L * 0.3); break;   // 分子滑過去
      case 'leap': for (let i = 0; i < 16; i++) { const f = rnd(700, 1500); hiss(o, t + i * 0.13, 0.16, f, f * 2.3, 6, 0.07, 0.01); } break;
      case 'silk': for (const [n, a] of [[60, 0], [67, 0.13], [72, 0.29]]) { tone(o, t + a, semi(n), 0.045, 0.003, 1.3, 'triangle'); hiss(o, t + a, 0.03, 4200, 2600, 1, 0.03, 0.001); } break;   // 絲黏住：撥弦
      case 'snap': hiss(o, t, 0.05, 3800, 1600, 1.4, 0.14, 0.001); tone(o, t, semi(72), 0.04, 0.002, 0.7, 'triangle'); hiss(o, t + 0.05, 1.3, 500, 1700, 0.8, 0.08, 0.3); break;
      case 'man': hiss(o, t, 2.6, 300, 620, 0.9, 0.13, 1.3); hiss(o, t + 2.4, 2.2, 620, 280, 0.9, 0.08, 0.6); break;              // 一口呼吸
      case 'grab': hiss(o, t, 0.6, 500, 1500, 1.1, 0.10, 0.28); break;
      case 'fall': hiss(o, t, L, 600, 2100, 1.0, 0.13, L * 0.55); break;
      case 'thud': { const W = { rock: [130, 0.9, 0.4], apple: [230, 0.5, 0.16], book: [170, 0.75, 0.22] }[ev.w]; hiss(o, t, W[2], W[0], 55, 0.9, W[1], 0.002, 'lowpass'); hiss(o, t, 0.08, 1400, 500, 0.8, 0.10 * W[1], 0.001); if (ev.w === 'rock') hiss(o, t + 0.06, 0.6, 2400, 900, 0.7, 0.05, 0.05); if (ev.w === 'apple') hiss(o, t + 0.5, 0.1, 220, 80, 0.9, 0.18, 0.002, 'lowpass'); if (ev.w === 'book') for (let i = 0; i < 6; i++) hiss(o, t + 0.05 + i * 0.03, 0.05, rnd(1500, 2600), 1200, 1, 0.05, 0.004); break; }
      case 'key': piano(o, t, 36 + ev.n, g, L); hiss(o, t, L * 0.5, 1800, 4200, 1.2, 0.010, 0.2); break;
      case 'motes': for (let i = 0; i < 44; i++) hiss(o, t + L * Math.random(), 0.008, rnd(3800, 8200), 3600, 2.5, 0.10 * rnd(0.2, 1), 0.0006); break;   // 灰塵的點聲
      case 'glide': hiss(o, t, L, 380, 1150, 0.8, 0.12, L * 0.5); break;
      case 'pass': hiss(o, t, 3.4, 420, 1500, 0.8, 0.20, 1.9); hiss(o, t + 1.9, 2.0, 1500, 300, 0.8, 0.13, 0.1); break;            // 從畫面中經過
      case 'cut': hiss(o, t, L, 2600, 5600, 1.6, 0.055, L * 0.6); hiss(o, t, L, 900, 1500, 0.9, 0.06, L * 0.5); break;
      case 'butter': for (let i = 0; i < 7; i++) hiss(o, t + i * 0.44, 0.5, 720, 320, 0.9, 0.11, 0.2); break;
      case 'sew': for (let i = 0; i < 18; i++) hiss(o, t + i * 0.12, 0.022, 2100, 1300, 2.2, 0.085 * (i % 2 ? 0.6 : 1), 0.001); break;       // 一針一針
      case 'pages': case 'book': for (let i = 0; i < (ev.k === 'book' ? 9 : 26); i++) hiss(o, t + i * (ev.k === 'book' ? 0.045 : 0.085) * rnd(0.7, 1.3), 0.07, rnd(1300, 2900), 900, 0.9, 0.075 * rnd(0.3, 1), 0.012); hiss(o, t, 0.3, 200, 110, 0.9, 0.14, 0.05, 'lowpass'); break;
      case 'touch': hiss(o, t, 0.035, 2600, 1500, 1.5, 0.12, 0.001); hiss(o, t + 0.02, 0.3, 700, 300, 0.8, 0.07, 0.03); break;       // 羽尖：很輕的一點
      case 'slide': hiss(o, t, L, 1600, 2700, 0.9, 0.09, L * 0.35); break;
      case 'rise': hiss(o, t, 1.7, 380, 1200, 0.9, 0.13, 0.9); break;
      case 'settle': hiss(o, t, 1.1, 900, 320, 0.7, 0.10, 0.18); hiss(o, t, 0.9, 3000, 1600, 0.8, 0.03, 0.1); break;
      case 'force': for (let i = 0; i < 9; i++) hiss(o, t + i * 0.42, 0.8, rnd(300, 480), rnd(900, 1400), 2.2, 0.06, 0.4); break;
      case 'wet': for (let i = 0; i < 22; i++) { const f = rnd(420, 900); hiss(o, t + L * (i / 22) * rnd(0.8, 1.1), 0.07, f, f * 1.7, 8, 0.075 * rnd(0.3, 1), 0.01); } hiss(o, t, L, 5200, 2400, 0.7, 0.022, L * 0.3); break;   // 從乾到溼
      case 'gust': hiss(o, t, L, 260, 1500, 0.6, 0.30, L * 0.5); hiss(o, t + 0.5, L, 1200, 3000, 0.7, 0.07, L * 0.5); break;
      case 'blow': hiss(o, t, 1.3, 900, 1700, 0.7, 0.24, 0.16); hiss(o, t + 0.2, 1.6, 1500, 500, 0.8, 0.10, 0.3); break;             // 吹一口氣
      case 'sand': hiss(o, t, 0.35, 2600, 1200, 0.7, 0.10, 0.01); hiss(o, t, 0.12, 220, 90, 0.9, 0.25, 0.002, 'lowpass'); break;
    }
  }
  return {
    start, play, get on() { return on; },
    setOn(v) { on = v; if (v) start(); if (ctx) master.gain.setTargetAtTime(v ? VOL * low : 0, ctx.currentTime, 0.05); },
    duck(v) { low = v ? 0.3 : 1; if (ctx && on) master.gain.setTargetAtTime(VOL * low, ctx.currentTime, 0.4); },   // 有歌在播：放小聲
    wind(v) { if (ctx && air) air.frequency.setTargetAtTime(300 + 500 * v, ctx.currentTime, 0.5); },             // 落得越快、越慌，風聲越尖
    destroy() { if (ctx) { const c = ctx; ctx = null; master.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => c.close(), 400); } },
  };
}
