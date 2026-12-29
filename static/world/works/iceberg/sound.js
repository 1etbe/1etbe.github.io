// 憤怒 · 聲音（全部用 Web Audio 即時合成，沒有音檔；聽得出音高的只有汽笛和玻璃瓶，跟著配樂《KIDS SEE GHOSTS - Reborn》的 C 大調，都落在主和弦 C、E、G 上；其他都沒有音高）
//   冰的吱嘎、水緣滴水、船撞冰山、餅乾糊掉屑、咒罵／啼哭（同一串音節、同一個節奏，只差怎麼聽）、爆裂、倒帶、塞上軟木塞、結晶、放上架子
//   const snd = createSound(); snd.start()（要在點擊之類的使用者動作裡呼叫一次）；snd.play(event, pan)
export function createSound(on0 = true) {
  const VOL = 0.55, AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, master, noise, verb, on = on0, low = 1, dripT = 0;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function start() {
    if (!AC || !on) return false;
    if (!ctx) {
      ctx = new AC(); master = ctx.createGain(); master.gain.value = VOL * low;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; master.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      verb = ctx.createConvolver(); const n = Math.floor(ctx.sampleRate * 1.8), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const q = b.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8); } verb.buffer = b; const vg = ctx.createGain(); vg.gain.value = 0.3; verb.connect(vg); vg.connect(master);
      // 底：冷空氣，和水面很輕的晃動
      const s = src(true), lp = filt('lowpass', 240, 0.6), g = ctx.createGain(), lfo = ctx.createOscillator(), dp = ctx.createGain(); g.gain.value = 0.07; lfo.frequency.value = 0.11; dp.gain.value = 0.03; lfo.connect(dp); dp.connect(g.gain); lfo.start(); s.connect(lp); lp.connect(g); g.connect(master);
      dripT = setInterval(drip, 420);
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
  // 玻璃：C7、E7、G7、C8 其中一個音，上面疊五度和八度
  const CEG = [2093, 2637, 3136, 4186], ceg = () => CEG[Math.floor(Math.random() * 4)];
  const glass = (o, t, g, f = 3136) => { for (const [k, a, d] of [[1, 1, 0.2], [1.5, 0.45, 0.13], [2, 0.4, 0.09]]) hiss(o, t, d, f * k, f * k, 30, g * a * 2, 0.001); };
  // 水緣滴下來的眼淚：一下、一下，疏密不一
  function drip() { if (!ctx || ctx.state !== 'running' || !on || Math.random() < 0.45) return; const t = ctx.currentTime + Math.random() * 0.3, f = rnd(700, 1500), o = pan(rnd(-0.7, 0.7), 0.9); hiss(o, t, 0.05, f * 0.7, f * 1.7, 9, rnd(0.15, 0.5), 0.002); }
  // 六個音節：罵人是硬的起音、窄而粗的共鳴；啼哭是同樣的時間點，換成一抽一抽的氣音、往下掉
  const SYL = [[0, 1, 620], [0.27, 0.85, 760], [0.54, 1.1, 540], [0.81, 0.7, 880], [1.08, 1, 660], [1.35, 1.25, 470]];
  function voice(o, t, cry) {
    for (const [a, g, f] of SYL) { const s = t + a + rnd(-0.01, 0.02);
      if (cry) { hiss(o, s, 0.24, f * 1.1, f * 0.72, 7, 0.30 * g, 0.07); hiss(o, s + 0.01, 0.2, f * 2.5, f * 1.9, 6, 0.12 * g, 0.06); hiss(o, s + 0.17, 0.12, 1700, 2600, 1.4, 0.045 * g, 0.05); }
      else { hiss(o, s, 0.2, f * 1.25, f * 0.95, 4.5, 0.55 * g, 0.004); hiss(o, s, 0.17, f * 2.7, f * 2.2, 5, 0.34 * g, 0.004); hiss(o, s, 0.045, 3600, 2400, 1.2, 0.26 * g, 0.001); hiss(o, s, 0.2, 190, 110, 1.2, 0.35 * g, 0.004, 'lowpass'); } }
    if (cry) hiss(o, t + 1.75, 0.9, 900, 2100, 1.3, 0.09, 0.6);   // 最後吸一口鼻子
  }
  // 每種聲音自己的音量（量過：最響的 0.1 秒，底噪約 0.004、小東西約 0.01、罵與哭 0.02–0.03、撞船 0.04、爆裂與倒帶 0.05）
  const LV = { crackle: 5, horn: 3.2, crash: 5, sink: 2.8, crumble: 4, feel: 3.6, curse: 2.6, cry: 4, burst: 2.8, rewind: 1.3, cork: 5, bond: 5.5, place: 6, clink: 8, drop: 12 };
  function play(ev, p = 0) {
    if (!ctx || ctx.state !== 'running' || !on) return; const t = ctx.currentTime + 0.01, o = ctx.createGain(); o.gain.value = LV[ev.k] || 1; o.connect(pan(p, 0.6));
    switch (ev.k) {
      case 'crackle': for (let i = 0; i < 22; i++) { const a = t + 2.6 * Math.pow(Math.random(), 0.7); hiss(o, a, 0.03, rnd(2600, 6800), 3800, 5, 0.12 * rnd(0.3, 1), 0.001); if (i % 5 === 0) hiss(o, a, 0.5, rnd(240, 420), rnd(420, 900), 13, 0.16, 0.06); } break;
      case 'horn': for (const f of [130.8, 196]) hiss(o, t, 1.5, f, f, 16, 0.55, 0.16); hiss(o, t, 1.4, 900, 700, 0.8, 0.02, 0.2); break;   // 很遠的汽笛（噪音過共鳴，C3 和 G3）
      case 'crash': hiss(o, t, 0.9, 170, 46, 0.8, 0.95, 0.003, 'lowpass'); for (let i = 0; i < 18; i++) hiss(o, t + i * 0.055 * rnd(0.5, 1.4), rnd(0.05, 0.35), rnd(500, 2600), rnd(400, 1700), 11, 0.16 * rnd(0.3, 1), 0.002); hiss(o, t + 0.05, 1.7, 420, 190, 9, 0.24, 0.1); break;
      case 'sink': hiss(o, t, 2.6, 700, 170, 1.1, 0.13, 0.4); for (let i = 0; i < 16; i++) { const a = t + 0.4 + 2.2 * Math.random(), f = rnd(260, 700); hiss(o, a, 0.07, f, f * 1.9, 8, 0.10 * rnd(0.4, 1), 0.006); } break;
      case 'crumble': for (let i = 0; i < 34; i++) hiss(o, t + 1.9 * Math.pow(Math.random(), 0.9), rnd(0.015, 0.06), rnd(900, 3400), rnd(700, 2000), 2.4, 0.12 * rnd(0.2, 1), 0.001); break;
      case 'feel': { const g = ev.soft ? 0.5 : 1, w = [[260, 150, 0.4], [420, 900, 0.5], [180, 70, 0.7], [1500, 1700, 0.45], [520, 330, 0.45], [230, 90, 0.8]][ev.id];   // 軟的東西被碰到：悶悶的一下，每一種不一樣
        if (ev.id === 3) for (let i = 0; i < 12; i++) hiss(o, t + i * 0.034, 0.028, w[0], w[1], 4, 0.12 * g, 0.004); else hiss(o, t, w[2], w[0], w[1], 2.2, 0.42 * g, 0.03); if (ev.id === 1) hiss(o, t + 0.2, 0.4, 900, 380, 4, 0.2 * g, 0.05); hiss(o, t + 0.05, 0.12, 380, 210, 1.5, 0.2 * g, 0.01, 'lowpass'); break; }
      case 'curse': voice(o, t, false); break;
      case 'cry': voice(o, t, true); break;
      case 'burst': hiss(o, t, 1.3, 260, 40, 0.7, 1.0, 0.002, 'lowpass'); hiss(o, t, 0.5, 2400, 500, 0.6, 0.5, 0.002); hiss(o, t + 0.1, 2.2, 700, 260, 0.6, 0.18, 0.1); break;
      case 'rewind': hiss(o, t, ev.L + 0.15, 90, 900, 0.8, 0.62, 0, 'lowpass', true); hiss(o, t + 0.3, ev.L - 0.15, 500, 4200, 0.9, 0.30, 0, 'bandpass', true); break;   // 倒著放：越來越大聲、突然停
      case 'cork': hiss(o, t + 0.12, 0.05, 420, 900, 5, 0.6, 0.001); hiss(o, t + 0.1, 0.09, 1300, 900, 3, 0.12, 0.02); glass(o, t + 0.13, 0.05); break;
      case 'bond': for (let i = 0; i < 12; i++) { const a = t + i * 0.24 * rnd(0.85, 1.15); glass(o, a, 0.035 * rnd(0.6, 1.2), i > 10 ? 4186 : ceg()); hiss(o, a, 0.02, 1500, 900, 3, 0.14, 0.001); } break;
      case 'place': glass(o, t, 0.09, 2093); hiss(o, t, 0.12, 330, 170, 2, 0.5, 0.002, 'lowpass'); break;
      case 'clink': for (let i = 0; i < 9; i++) glass(o, t + i * 0.09 * rnd(0.5, 1.5), 0.05 * rnd(0.5, 1.2), ceg()); break;
      case 'drop': hiss(o, t, 0.09, 420, 1100, 7, 0.4, 0.003); hiss(o, t + 0.12, 0.06, 700, 1500, 8, 0.16, 0.003); break;
    }
  }
  return {
    start, play, get on() { return on; },
    setOn(v) { on = v; if (v) start(); if (ctx) master.gain.setTargetAtTime(v ? VOL * low : 0, ctx.currentTime, 0.05); },
    duck(v) { low = v ? 0.3 : 1; if (ctx && on) master.gain.setTargetAtTime(VOL * low, ctx.currentTime, 0.4); },   // 有歌在播：放小聲
    destroy() { clearInterval(dripT); if (ctx) { const c = ctx; ctx = null; master.gain.setTargetAtTime(0, c.currentTime, 0.08); setTimeout(() => c.close(), 400); } },
  };
}
