// 憤怒的聲音 · 聲音（全部用 Web Audio 即時合成，沒有音檔）
//   這篇寫的就是聲音，所以這件的聲音有音高：哨音 → 女聲的尖叫 → 中性聲 → 男人的聲音，一路往下滑、越低越大聲（「頻率越低 聲音整體就越大」）。
//   音高全部從 KEY 算出來，長音、開頭、結尾都落在主音 D 和它的五度 A 上（沒有用到三度，所以大小調都合）。
//   配樂是《Death - Symbolic》：吉他整把降到 D，開頭的 riff 壓在空弦 D 上，所以主音取 D（Tunebat、SongBPM 標的是 F♯ 小調，是程式自動判斷的，和吉他譜對不上）。換歌時把 KEY 改成那首歌的主音。
//   水燒開、哨音、貼著耳朵劃過、三種嗓音、在房間裡反彈、一群聲音互相爭吵、水泥變成鐵、鐵牆共振、轟、加熱、裂開、衝出去、鐵片落地
//   const snd = createSound(); snd.start()（要在點擊之類的使用者動作裡呼叫一次）；snd.play(event, pan)
export const KEY = 36.708;   // 主音：D1
export function createSound(on0 = true) {
  const VOL = 0.55, AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, noise, verb, drive, on = on0, low = 1;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start() {
    if (!AC || !on) return false;
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = VOL * low;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 5; master.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // 鐵房間的殘響：短、硬、有幾次清楚的反彈
      verb = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 1.5), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < n; i++) { const t = i / ctx.sampleRate, e = 1 + 1.6 * Math.exp(-(((t % 0.043) / 0.004) ** 2)) * Math.exp(-t * 6); q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * e; } } verb.buffer = b; const vg = ctx.createGain(); vg.gain.value = 0.32; verb.connect(vg); vg.connect(master);
      drive = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; drive[i] = Math.tanh(x * 3.2); }   // 破音
      // 底：瓦斯火的聲音
      const s = src(true), lp = filt('bandpass', 420, 0.5), g = ctx.createGain(), lfo = ctx.createOscillator(), dp = ctx.createGain(); g.gain.value = 0.020; lfo.frequency.value = 0.4; dp.gain.value = 0.006; lfo.connect(dp); dp.connect(g.gain); lfo.start(); s.connect(lp); lp.connect(g); g.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  const src = (loop) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = !!loop; if (loop) s.start(0, Math.random()); return s; };
  const filt = (type, f, q) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const pan = (p, wet = 0.5) => { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (n.pan) n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(master); if (wet) { const w = ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(verb); } return n; };
  // 一段噪音：音色從 f0 滑到 f1；att 起音
  function hiss(out, t, dur, f0, f1, q, g, att = 0.01, type = 'bandpass') {
    const s = src(), b = filt(type, f0, q), e = ctx.createGain(); s.loop = true; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    e.gain.setValueAtTime(0.0001, t); e.gain.linearRampToValueAtTime(g, t + att); e.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(b); b.connect(e); e.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  // 一個音：波形、一串 [時間, 頻率]、包絡 [時間, 大小]；wob 抖音 [快慢, 幾成]
  function note(out, type, F, G, wob) {
    const o = ctx.createOscillator(), e = ctx.createGain(), t0 = F[0][0], t1 = G[G.length - 1][0]; o.type = type; F.forEach(([t, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(f, t) : o.frequency.setValueAtTime(f, t)));
    e.gain.setValueAtTime(0.0001, t0); G.forEach(([t, g]) => e.gain.linearRampToValueAtTime(Math.max(g, 0.0001), t)); if (wob) { const l = ctx.createOscillator(), d = ctx.createGain(); l.frequency.value = wob[0]; d.gain.value = F[0][1] * wob[1]; l.connect(d); d.connect(o.frequency); l.start(t0); l.stop(t1 + 0.05); }
    o.connect(e); e.connect(out); o.start(t0); o.stop(t1 + 0.05); return o;
  }
  // 嗓音：兩個稍微不準的鋸齒波 → 破音 → 三個共鳴（母音「啊」）；形狀照人的喉嚨，不是任何人的錄音
  const TONE = [{ f: 24, form: [980, 1560, 3000], g: 0.40, rasp: 0.10 }, { f: 8, form: [760, 1240, 2650], g: 0.62, rasp: 0.10 }, { f: 2, form: [560, 980, 2350], g: 1.15, rasp: 0.22 }];
  function voice(out, t, k, dur, from, to, g = 1) {
    const V = TONE[k], f = KEY * V.f, ws = ctx.createWaveShaper(), mix = ctx.createGain(); ws.curve = drive; mix.gain.value = 0.30 * V.g * g; ws.connect(mix); mix.connect(out);
    V.form.forEach((c, i) => { const b = filt('bandpass', c, [4, 6, 7][i]), a = ctx.createGain(); a.gain.value = [1, 0.55, 0.28][i]; b.connect(a); a.connect(ws); const F = [[t, from || f], [t + (from ? 0.45 : 0.01), f], [t + dur * 0.72, f * 0.995], [t + dur, to || f]], G = [[t + 0.09, 0.5], [t + dur * 0.8, 0.42], [t + dur + 0.02, 0]]; note(b, 'sawtooth', F, G, [5.6, 0.012]); if (i === 0) { note(b, 'sawtooth', F.map(([x, y]) => [x, y * 1.007]), G, [6.3, 0.012]); } });
    hiss(out, t, dur, V.form[1] * 1.6, V.form[1], 1.2, V.rasp * g, 0.08);
    if (k === 2) { note(out, 'sine', [[t, f], [t + dur * 0.72, f], [t + dur, f / 2]], [[t + 0.12, 0.22 * g], [t + dur * 0.8, 0.26 * g], [t + dur, 0]]); for (let i = 0; i < dur * 22; i++) hiss(out, t + 0.1 + i / 22, 0.035, 240, 150, 2, 0.10 * g, 0.003); }   // 低的：胸腔、喉嚨裡的顆粒
  }
  // 鐵：同一下敲擊分給幾個互不成比例的共鳴（聽得出是金屬，聽不出是哪個音）
  const clang = (o, t, f, g, dur) => { for (const [k, a] of [[1, 1], [1.483, 0.7], [2.117, 0.55], [2.93, 0.4], [4.31, 0.25]]) hiss(o, t, dur / Math.sqrt(k), f * k, f * k * 0.995, 26, g * a * 2.2, 0.001); };
  // 每種聲音自己的音量（量過：最響的 0.1 秒，底噪約 0.002、小東西約 0.01–0.02、哨音 0.025、嗓音 0.03 → 0.045 → 0.075（越低越大）、轟與裂開約 0.1）
  const LV = { boil: 6, whistle: 0.95, graze: 1.8, voice0: 1, voice1: 1.4, voice2: 0.85, ping: 1.7, crowd: 2, vein: 2.2, freeze: 5, flat: 6, drone: 0.85, boom: 0.9, heat: 1.9, crack: 4.5, rush: 0.8, shard: 9, cast: 2, drum: 0.7, thud: 9 };
  function play(ev, p = 0) {
    if (!ctx || ctx.state !== 'running' || !on) return; const t = ctx.currentTime + 0.01, o = ctx.createGain(); o.gain.value = LV[ev.k === 'voice' ? 'voice' + ev.v : ev.k] || 1; o.connect(pan(p, ev.k === 'graze' ? 0.05 : 0.6)); const K = KEY;
    switch (ev.k) {
      case 'boil': for (let i = 0; i < 46; i++) { const a = t + 6 * Math.random(), f = rnd(180, 520); hiss(o, a, 0.07, f, f * 1.8, 7, 0.10 * rnd(0.3, 1), 0.008); } for (let i = 0; i < 16; i++) hiss(o, t + i * 0.36 * rnd(0.8, 1.2), 0.05, rnd(900, 1500), 700, 9, 0.12, 0.001); break;   // 冒泡、壺蓋喀喀響
      case 'whistle': { const L = ev.L, a = [[t, K * 32], [t + 0.9, K * 64], [t + L - 1.5, K * 64], [t + L, K * 24]]; note(o, 'sine', a, [[t + 0.7, 0.05], [t + L - 1.4, 0.075], [t + L, 0.03], [t + L + 0.1, 0]], [6.5, 0.012]); note(o, 'triangle', a.map(([x, y]) => [x, y * 1.004]), [[t + 0.7, 0.02], [t + L - 1.2, 0.03], [t + L + 0.1, 0]], [7.1, 0.014]); hiss(o, t, L, K * 64, K * 40, 5, 0.10, 0.8);
        for (let i = 0; i < 70; i++) hiss(o, t + 1.6 + (L - 2.6) * Math.random(), 0.012, rnd(2200, 6200), 2600, 2, 0.16 * rnd(0.2, 1), 0.0008); break; }   // 哨音＋破音的顆粒，最後往下滑到女聲
      case 'graze': hiss(o, t, 0.42, 1500, 6400, 1.6, 0.20, 0.17); hiss(o, t + 0.2, 0.5, 5200, 900, 1.4, 0.14, 0.04); break;
      case 'voice': if (ev.short) { voice(o, t, ev.v, 0.75, 0, 0, 0.9); break; } voice(o, t, ev.v, [2.75, 2.65, 3.7][ev.v], [K * 32, K * 24, K * 8][ev.v], [K * 8, K * 2, K][ev.v]); break;
      case 'ping': { const f = K * [24, 8, 2][Math.min(2, Math.round(ev.v))], g = ev.g * [0.5, 0.75, 1][Math.min(2, Math.round(ev.v))]; note(o, 'triangle', [[t, f], [t + 0.16, f * 0.99]], [[t + 0.006, 0.09 * g], [t + 0.18, 0]]); hiss(o, t, 0.06, f * 4, f * 3, 3, 0.10 * g, 0.001); if (ev.iron) clang(o, t, rnd(300, 900), 0.03 * g, 0.4); break; }
      case 'crowd': { const L = ev.L, G = (g) => [[t + L * 0.25, g * 0.25], [t + L * 0.6, g * 0.8], [t + L, g], [t + L + 2.2, g * 0.5], [t + L + 5, 0]]; const ws = ctx.createWaveShaper(), mg = ctx.createGain(); ws.curve = drive; mg.gain.value = 0.16; ws.connect(mg); mg.connect(o);   // 一群：同一個音稍微不準，互相打拍子，越吵越大
        for (const [m, d, f0, g] of [[2, 0, 560, 0.5], [2, 0.017, 700, 0.5], [3, 0, 820, 0.36], [3, 0.013, 1000, 0.36], [4, 0, 900, 0.3], [4, 0.011, 1300, 0.3], [8, 0, 1500, 0.16], [8, 0.007, 2500, 0.14]]) { const b = filt('bandpass', f0, 3.5); b.connect(ws); const end = t + L + 5; note(b, 'sawtooth', [[t, K * m * (1 + d)], [end, K * m * (1 + d)]], G(g), [rnd(0.3, 1.2), 0.012]); } hiss(o, t, L + 4, 700, 1100, 0.7, 0.05, L * 0.8); break; }
      case 'vein': for (let i = 0; i < 5; i++) for (const [a, g] of [[0, 1], [0.2, 0.65]]) hiss(o, t + i * 0.78 + a, 0.2, 95, 52, 1.6, 0.7 * g, 0.006, 'lowpass'); for (let i = 0; i < 40; i++) hiss(o, t + 3.6 * Math.random(), 0.02, rnd(500, 1500), 700, 5, 0.06 * rnd(0.3, 1), 0.002); break;
      case 'freeze': for (let i = 0; i < 26; i++) { const a = t + 2.9 * Math.pow(i / 26, 0.8) + rnd(0, 0.1); hiss(o, a, rnd(0.06, 0.4), rnd(500, 1100), rnd(1200, 3400), 16, 0.13 * rnd(0.4, 1), 0.02); } hiss(o, t, 3.1, 380, 2600, 1.4, 0.06, 2.4); break;
      case 'flat': clang(o, t + 0.2, 176, 0.22, 1.4); hiss(o, t + 0.2, 0.4, 170, 60, 0.9, 0.6, 0.002, 'lowpass'); break;
      case 'drone': { const L = ev.L, G = (g) => [[t + L * 0.4, g * 0.4], [t + L * 0.85, g], [t + L, g * 1.1], [t + L + 0.3, 0]], tr = ctx.createGain(), l = ctx.createOscillator(), d = ctx.createGain(); tr.gain.value = 0.7; d.gain.value = 0.35; l.frequency.setValueAtTime(5, t); l.frequency.linearRampToValueAtTime(17, t + L); l.connect(d); d.connect(tr.gain); l.start(t); l.stop(t + L + 0.5); tr.connect(o);   // 牆跟著共振：主音和五度，抖得越來越快
        const lp = filt('lowpass', 220, 0.9); lp.frequency.setValueAtTime(160, t); lp.frequency.linearRampToValueAtTime(900, t + L); lp.connect(tr); note(lp, 'sawtooth', [[t, K * 2], [t + L, K * 2]], G(0.16)); note(lp, 'sawtooth', [[t, K * 2.012], [t + L, K * 2.012]], G(0.13)); note(lp, 'sawtooth', [[t, K * 3], [t + L, K * 3]], G(0.05)); for (const f of [311, 467, 741]) hiss(tr, t, L, f, f * 1.01, 30, 0.16, L * 0.8); break; }
      case 'boom': note(o, 'sine', [[t, K * 3], [t + 0.5, K]], [[t + 0.004, 0.55 * ev.g], [t + 0.16, 0.34 * ev.g], [t + 0.9, 0]]); hiss(o, t, 0.7, 260, 50, 0.7, 0.85 * ev.g, 0.002, 'lowpass'); clang(o, t, 132, 0.20 * ev.g, 1.5); hiss(o, t, 0.09, 1900, 700, 0.8, 0.20 * ev.g, 0.001); break;
      case 'heat': hiss(o, t, ev.L + 0.2, 300, 1900, 0.7, 0.13, ev.L * 0.92); for (let i = 0; i < 26; i++) clang(o, t + ev.L * Math.pow(Math.random(), 0.6), rnd(700, 2100), 0.02 * rnd(0.4, 1), 0.12); break;   // 鐵加熱時脹開的喀喀聲
      case 'crack': hiss(o, t, 1.2, 230, 38, 0.7, 1.0, 0.002, 'lowpass'); hiss(o, t, 0.7, 4200, 500, 0.7, 0.5, 0.002); for (let i = 0; i < 16; i++) hiss(o, t + i * 0.045 * rnd(0.6, 1.4), rnd(0.05, 0.25), rnd(700, 3200), rnd(400, 1400), 10, 0.17 * rnd(0.4, 1), 0.001); clang(o, t, 98, 0.25, 2.2); break;
      case 'rush': hiss(o, t, 2.8, 2600, 170, 0.8, 0.42, 0.18); for (const [k, a, x, g] of [[0, 0, 4 / 3, 0.8], [1, 0.12, 1.5, 0.8], [2, 0.26, 1.5, 0.8]]) voice(o, t + a, k, 1.9, K * TONE[k].f * x, K * TONE[k].f * 0.5, g); break;   // 從身邊飛過去，音高往下掉
      case 'shard': { const f = 700 + 2600 * (1 - ev.g) * rnd(0.7, 1.2); clang(o, t, f, 0.10 * ev.g, 0.75); clang(o, t + 0.16, f * 1.03, 0.045 * ev.g, 0.4); clang(o, t + 0.27, f * 0.98, 0.02 * ev.g, 0.3); hiss(o, t, 0.05, 420, 200, 1.4, 0.2 * ev.g, 0.001, 'lowpass'); break; }
      case 'cast': hiss(o, t, 2.8, 170, 330, 0.8, 0.34, 1.6, 'lowpass'); for (let i = 0; i < 30; i++) { const f = rnd(110, 300); hiss(o, t + 2.4 * Math.random(), 0.09, f, f * 1.5, 6, 0.13 * rnd(0.3, 1), 0.01); } break;   // 混凝土灌進來
      case 'drum': note(o, 'sine', [[t, K * 6], [t + 0.25, K * 4]], [[t + 0.004, 0.34], [t + 0.12, 0.18], [t + 0.7, 0]]); hiss(o, t, 0.05, 900, 400, 1.2, 0.16, 0.001); break;
      case 'thud': if (ev.iron) { clang(o, t, 190, 0.22, 1.2); hiss(o, t, 0.2, 190, 80, 1, 0.4, 0.002, 'lowpass'); } else { hiss(o, t, 0.16, 240, 90, 1.1, 0.6, 0.002, 'lowpass'); hiss(o, t, 0.03, 1500, 800, 1.5, 0.07, 0.001); } break;
    }
  }
  return {
    start, play, get on() { return on; },
    setOn(v) { on = v; if (v) start(); if (ctx) master.gain.setTargetAtTime(v ? VOL * low : 0, ctx.currentTime, 0.05); },
    duck(v) { low = v ? 0.3 : 1; if (ctx && on) master.gain.setTargetAtTime(VOL * low, ctx.currentTime, 0.4); },   // 有歌在播：放小聲
    destroy() { if (ctx) { const c = ctx; ctx = null; master.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => c.close(), 400); } },
  };
}
