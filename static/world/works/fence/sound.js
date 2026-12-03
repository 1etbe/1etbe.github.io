// 路邊的交叉鐵柵欄 · 聲音（全部用 Web Audio 即時合成，沒有音檔）
//   叮：鐵條交會（E 大調五聲音階隨機選音）  嘶嘶：手指滑過（空洞的管腔共鳴）   沙沙：風   嘎啦：柵欄晃動   機車經過
//   const snd = createSound();  snd.start()（要在點擊之類的使用者動作裡呼叫一次）
export function createSound() {
  // 總音量與低頻過濾（網站主人指定：音量 −40%，濾掉 300 Hz 以下）
  const VOL = 0.9 * 0.6, LOWCUT = 300;
  // 摸鐵線（嘶嘶）的效果：tremolo 速度（Hz）與深度（0–1）、回音的間隔（秒）與音量、殘響長度（秒）與音量
  const TREM_RATE = 5.5, TREM_DEPTH = 0.6, ECHO_TIME = 0.32, ECHO_MIX = 0.4, VERB_TIME = 2.2, VERB_MIX = 0.35;
  let ctx = null, master = null, noise = null, hissG = null, hissF = null, windG = null, windF = null, on = true;
  const AC = window.AudioContext || window.webkitAudioContext;

  function start() {
    if (!AC) return false;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = on ? VOL : 0;
      // 所有聲音都經過：總音量 → 高通濾波（切掉 300 Hz 以下，兩段疊成較陡的斜率）→ 壓縮器 → 喇叭
      const hp1 = ctx.createBiquadFilter(), hp2 = ctx.createBiquadFilter();
      hp1.type = hp2.type = 'highpass'; hp1.frequency.value = hp2.frequency.value = LOWCUT; hp1.Q.value = hp2.Q.value = 0.707;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      master.connect(hp1); hp1.connect(hp2); hp2.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      // 嘶嘶：噪音 → 帶通 → 短延遲回授（像對著一根空心鐵管）
      const hs = loop(); hissF = ctx.createBiquadFilter(); hissF.type = 'bandpass'; hissF.frequency.value = 2600; hissF.Q.value = 1.1;
      const sum = ctx.createGain(), dl = ctx.createDelay(0.05), fb = ctx.createGain();
      dl.delayTime.value = 0.0042; fb.gain.value = 0.62;
      hissG = ctx.createGain(); hissG.gain.value = 0;
      hs.connect(hissF); hissF.connect(sum); sum.connect(dl); dl.connect(fb); fb.connect(sum); sum.connect(hissG);
      // 摸鐵線的聲音再加效果（網站主人指定）：tremolo → 原聲＋回音一次（delay 不回授）＋殘響
      const trem = ctx.createGain(), lfo = ctx.createOscillator(), depth = ctx.createGain();
      trem.gain.value = 1 - TREM_DEPTH / 2; depth.gain.value = TREM_DEPTH / 2;
      lfo.type = 'sine'; lfo.frequency.value = TREM_RATE; lfo.connect(depth); depth.connect(trem.gain); lfo.start();
      hissG.connect(trem); trem.connect(master);
      const echo = ctx.createDelay(1), echoG = ctx.createGain();
      echo.delayTime.value = ECHO_TIME; echoG.gain.value = ECHO_MIX;
      trem.connect(echo); echo.connect(echoG); echoG.connect(master);
      const verb = ctx.createConvolver(), verbG = ctx.createGain();
      verb.buffer = impulse(VERB_TIME); verbG.gain.value = VERB_MIX;
      trem.connect(verb); echoG.connect(verb); verb.connect(verbG); verbG.connect(master);
      // 沙沙：柔和的風
      const ws = loop(); windF = ctx.createBiquadFilter(); windF.type = 'bandpass'; windF.frequency.value = 1300; windF.Q.value = 0.6;
      windG = ctx.createGain(); windG.gain.value = 0;
      ws.connect(windF); windF.connect(windG); windG.connect(master);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }
  // 殘響用的脈衝響應：左右聲道各一段指數衰減的噪音
  function impulse(sec) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
    return b;
  }
  function loop() { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = Math.random(); s.start(); return s; }
  const ready = () => ctx && ctx.state === 'running' && on;
  function panner(p) { const n = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (n) { n.pan.value = Math.max(-1, Math.min(1, p)); n.connect(master); return n; } return master; }
  function burst(t, dur, f, q, g, out) {
    const s = ctx.createBufferSource(); s.buffer = noise; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
    const e = ctx.createGain(); e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp); bp.connect(e); e.connect(out); s.start(t, Math.random() * 1.5, dur + 0.02);
  }

  // 叮：鐵條交會時，從 E 大調五聲音階（E F# G# B C#）兩個八度裡隨機挑一個音
  //   E4 F#4 G#4 B4 C#5 · E5 F#5 G#5 B5 C#6 · E6（網站主人指定）
  //   基音最響、泛音很淡，音高才聽得清楚；只留一點點不成倍數的泛音當鐵的質感
  const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24].map((s) => 329.63 * Math.pow(2, s / 12));
  let lastClang = 0;
  function clang(pan = 0, big = 0, far = 1) {
    if (!ready()) return;
    const t = ctx.currentTime; if (t - lastClang < 0.07) return; lastClang = t;
    const out = panner(pan), f0 = SCALE[Math.floor(Math.random() * SCALE.length)], g0 = (big ? 0.11 : 0.07) * far;
    [[1, 1, 1.6], [2, 0.22, 0.9], [2.76, 0.12, 0.5], [5.4, 0.05, 0.25]].forEach(([r, a, dec]) => {
      const o = ctx.createOscillator(), e = ctx.createGain(); o.type = 'sine'; o.frequency.value = f0 * r;
      e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g0 * a, t + 0.003); e.gain.exponentialRampToValueAtTime(0.0001, t + dec * (big ? 1.4 : 1));
      o.connect(e); e.connect(out); o.start(t); o.stop(t + dec * 1.5 + 0.05);
    });
    burst(t, 0.03, 3200, 1.5, g0 * 0.8, out);
  }
  // 嘶嘶：level 0–1（跟手指滑動的速度）
  function hiss(level) {
    if (!ctx) return;
    const t = ctx.currentTime, l = Math.max(0, Math.min(1, level));
    hissG.gain.setTargetAtTime(l * 0.22, t, 0.04);
    hissF.frequency.setTargetAtTime(1900 + l * 1600, t, 0.08);
  }
  function wind(g) {
    if (!ctx) return;
    const t = ctx.currentTime;
    windG.gain.setTargetAtTime(g * 0.05, t, 0.3);
    windF.frequency.setTargetAtTime(900 + g * 900, t, 0.5);
  }
  // 嘎啦：一串鬆動的金屬喀喀聲
  function rattle(g = 0.7, pan = 0) {
    if (!ready()) return;
    const out = panner(pan); let t = ctx.currentTime + 0.02;
    const n = 4 + Math.floor(Math.random() * 7);
    for (let i = 0; i < n; i++) {
      burst(t, 0.018, 1500 + Math.random() * 1400, 7, 0.08 * g, out);
      const o = ctx.createOscillator(), e = ctx.createGain(); o.frequency.value = 2100 + Math.random() * 900;
      e.gain.setValueAtTime(0.012 * g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); o.connect(e); e.connect(out); o.start(t); o.stop(t + 0.08);
      t += 0.025 + Math.random() * 0.06;
    }
  }
  // 機車從一邊騎到另一邊
  function scooter(dir = 1) {
    if (!ready()) return;
    const t = ctx.currentTime, dur = 3.6;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; lp.Q.value = 2;
    const e = ctx.createGain(); e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(0.05, t + dur * 0.45); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [1, 2.01].forEach((m) => {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(92 * m, t); o.frequency.linearRampToValueAtTime(96 * m, t + dur * 0.45); o.frequency.linearRampToValueAtTime(78 * m, t + dur);
      o.connect(lp); o.start(t); o.stop(t + dur + 0.1);
    });
    lp.connect(e);
    if (p) { p.pan.setValueAtTime(-0.9 * dir, t); p.pan.linearRampToValueAtTime(0.9 * dir, t + dur); e.connect(p); p.connect(master); } else e.connect(master);
  }
  function setOn(v) { on = v; if (master) master.gain.setTargetAtTime(v ? VOL : 0, ctx.currentTime, 0.05); if (v) start(); }
  function destroy() { if (ctx) { ctx.close(); ctx = null; } }
  return { start, clang, hiss, wind, rattle, scooter, setOn, get on() { return on; }, destroy };
}
