'use strict';
// =====================================================================
//  효과음 - Web Audio API 로 실시간 합성 (음원 파일 없음)
//  브라우저 정책상 첫 키 입력/클릭 때 sfx.init() 으로 오디오를 켭니다.
// =====================================================================
const sfx = (() => {
  const VOLUME = 0.6;
  let ac = null, master, noiseBuf;
  let engOsc, engOsc2, engFilter, engGain, skidFilter, skidGain;
  let muted = localStorage.getItem('zd_mute') === '1';
  const last = {};
  const rand = (a, b) => a + Math.random() * (b - a);

  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = muted ? 0 : VOLUME;
    const comp = ac.createDynamicsCompressor();
    master.connect(comp); comp.connect(ac.destination);

    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    // 엔진 (지속음)
    engOsc = ac.createOscillator(); engOsc.type = 'sawtooth';
    engOsc2 = ac.createOscillator(); engOsc2.type = 'square';
    engFilter = ac.createBiquadFilter(); engFilter.type = 'lowpass'; engFilter.frequency.value = 400;
    engGain = ac.createGain(); engGain.gain.value = 0;
    engOsc.connect(engFilter); engOsc2.connect(engFilter); engFilter.connect(engGain); engGain.connect(master);
    engOsc.start(); engOsc2.start();

    // 타이어 스키드 (지속음)
    const skid = ac.createBufferSource(); skid.buffer = noiseBuf; skid.loop = true;
    skidFilter = ac.createBiquadFilter(); skidFilter.type = 'bandpass'; skidFilter.frequency.value = 1800; skidFilter.Q.value = 5;
    skidGain = ac.createGain(); skidGain.gain.value = 0;
    skid.connect(skidFilter); skidFilter.connect(skidGain); skidGain.connect(master);
    skid.start();
  }

  const ok = (name, ms) => {
    if (!ac || muted) return false;
    const now = performance.now();
    if (name && last[name] && now - last[name] < ms) return false;
    if (name) last[name] = now;
    return true;
  };

  function noise(dur, o = {}) {
    const t = ac.currentTime + (o.delay || 0);
    const src = ac.createBufferSource(); src.buffer = noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = o.type || 'lowpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.freqEnd) f.frequency.exponentialRampToValueAtTime(o.freqEnd, t + dur);
    const gn = ac.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(o.gain || 0.4, t + (o.attack || 0.003));
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(gn); gn.connect(master);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  function tone(freq, dur, o = {}) {
    const t = ac.currentTime + (o.delay || 0);
    const osc = ac.createOscillator(); osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, t + dur);
    const gn = ac.createGain();
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(o.gain || 0.3, t + (o.attack || 0.005));
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gn); gn.connect(master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  return {
    init,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      localStorage.setItem('zd_mute', muted ? '1' : '0');
      if (master) master.gain.setTargetAtTime(muted ? 0 : VOLUME, ac.currentTime, 0.02);
    },

    // 매 프레임: 엔진음 / 스키드음
    update(speed, throttle, drifting, active) {
      if (!ac) return;
      const t = ac.currentTime;
      engGain.gain.setTargetAtTime(active ? 0.06 + (throttle ? 0.05 : 0) : 0, t, 0.08);
      const f = 42 + speed * 0.17 + (throttle ? 12 : 0);
      engOsc.frequency.setTargetAtTime(f, t, 0.06);
      engOsc2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
      engFilter.frequency.setTargetAtTime(280 + speed * 1.4 + (throttle ? 350 : 0), t, 0.08);
      skidGain.gain.setTargetAtTime(active && drifting ? 0.07 + Math.min(0.08, speed / 6000) : 0, t, 0.05);
      skidFilter.frequency.setTargetAtTime(1400 + speed * 0.9, t, 0.1);
    },

    // 타격: 킥(저음 펀치) + 순간 클릭 + 살덩이 퍽
    hit() {
      if (!ok('hit', 35)) return;
      const v = rand(0.85, 1.15);
      tone(170 * v, 0.17, { gain: 0.75, freqEnd: 40, attack: 0.001 });
      noise(0.018, { type: 'highpass', freq: 2800, gain: 0.5, attack: 0.001 });
      noise(0.13, { type: 'bandpass', freq: 750 * v, freqEnd: 260, q: 1.3, gain: 0.5 });
    },
    // 무기 탄환/작살이 꽂히는 소리 (짧고 단단하게)
    wHit(heavy) {
      if (!ok('whit', 45)) return;
      const v = rand(0.9, 1.1);
      noise(0.012, { type: 'highpass', freq: 4000, gain: 0.35, attack: 0.001 });
      noise(0.06, { type: 'bandpass', freq: 1400 * v, freqEnd: 500, q: 2, gain: heavy ? 0.45 : 0.3 });
      tone((heavy ? 150 : 230) * v, heavy ? 0.12 : 0.07, { gain: heavy ? 0.5 : 0.3, freqEnd: 60, attack: 0.001 });
    },
    // 차체로 들이받음: 둔탁한 쿵 + 철판 울림
    ram(k = 1) {
      if (!ok('ram', 40)) return;
      tone(95, 0.24, { gain: 0.6 + 0.3 * k, freqEnd: 28, attack: 0.001 });
      noise(0.02, { type: 'highpass', freq: 2200, gain: 0.5, attack: 0.001 });
      tone(310, 0.12, { type: 'square', gain: 0.09, freqEnd: 150 });
      tone(523, 0.18, { type: 'triangle', gain: 0.07, freqEnd: 470 });
      noise(0.16, { type: 'bandpass', freq: 1100, freqEnd: 400, q: 0.9, gain: 0.3 + 0.2 * k });
    },
    splat()  {
      if (!ok('splat', 45)) return;
      tone(120, 0.22, { gain: 0.8, freqEnd: 30, attack: 0.001 });
      noise(0.3, { freq: 2000, freqEnd: 220, gain: 0.6 });
      noise(0.07, { type: 'bandpass', freq: 3200, q: 3, gain: 0.4, delay: 0.012 });   // 뼈 부서지는 소리
      noise(0.05, { type: 'bandpass', freq: 2400, q: 3, gain: 0.3, delay: 0.05 });
    },
    stone()  { if (!ok('stone', 50)) return; noise(0.13, { type: 'bandpass', freq: 2600, q: 2, gain: 0.35 }); tone(340, 0.07, { type: 'triangle', gain: 0.15, freqEnd: 170 }); },
    boom()   { if (!ok('boom', 60)) return; noise(0.9, { freq: 900, freqEnd: 60, gain: 0.9 }); tone(62, 0.6, { gain: 0.6, freqEnd: 24 }); },
    crash(v) {
      if (!ok('crash', 150)) return;
      const k = Math.min(1, v / 500);
      tone(80, 0.3, { gain: 0.3 + 0.6 * k, freqEnd: 26, attack: 0.001 });            // 쿵
      noise(0.025, { type: 'highpass', freq: 2000, gain: 0.3 + 0.3 * k, attack: 0.001 });
      noise(0.4, { type: 'bandpass', freq: 1100, freqEnd: 350, q: 0.8, gain: 0.3 + 0.45 * k });
      [347, 513, 781].forEach((f) => tone(f * rand(0.95, 1.05), 0.35 + 0.3 * k, { type: 'triangle', gain: 0.03 + 0.07 * k, freqEnd: f * 0.85 }));   // 철판 울림
      if (k > 0.5) noise(0.25, { type: 'highpass', freq: 4500, gain: 0.15 * k, delay: 0.03 });   // 파편
    },
    spit()   { if (!ok('spit', 80)) return; noise(0.16, { type: 'bandpass', freq: 600, freqEnd: 1900, q: 3, gain: 0.25 }); },
    acid()   { if (!ok('acid', 80)) return; noise(0.35, { type: 'highpass', freq: 2200, gain: 0.3 }); tone(210, 0.2, { type: 'square', gain: 0.1, freqEnd: 90 }); },
    hurt()   { if (!ok('hurt', 320)) return; noise(0.1, { type: 'bandpass', freq: 3000, q: 4, gain: 0.2 }); tone(150, 0.1, { type: 'square', gain: 0.08, freqEnd: 110 }); },
    groan()  { if (!ok('groan', 900)) return; tone(95 + Math.random() * 35, 0.7, { type: 'sawtooth', gain: 0.05, freqEnd: 65, attack: 0.15 }); },
    pickup() { if (!ok()) return; tone(660, 0.1, { type: 'triangle', gain: 0.25 }); tone(990, 0.16, { type: 'triangle', gain: 0.25, delay: 0.08 }); },
    combo(n) {
      if (!ok()) return;
      const base = 520 + Math.min(n, 40) * 8;
      [1, 1.25, 1.5, 2].forEach((m, i) => tone(base * m, 0.14, { type: 'triangle', gain: 0.2, delay: i * 0.06 }));
    },
    xp()     { if (!ok('xp', 40)) return; tone(1200 + Math.random() * 300, 0.06, { type: 'triangle', gain: 0.08 }); },
    levelUp() { if (!ok()) return; [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i === 4 ? 0.4 : 0.12, { type: 'triangle', gain: 0.2, delay: i * 0.07 })); },
    // 머신건 "따": 총구 폭발음(저음 펀치) + 날카로운 크랙
    shoot()   {
      if (!ok('shoot', 55)) return;
      const v = rand(0.92, 1.08);
      noise(0.012, { type: 'highpass', freq: 3000, gain: 0.55, attack: 0.001 });
      noise(0.07, { type: 'bandpass', freq: 1700 * v, freqEnd: 700, q: 1, gain: 0.55, attack: 0.001 });
      tone(240 * v, 0.07, { type: 'square', gain: 0.14, freqEnd: 80, attack: 0.001 });
      tone(130 * v, 0.08, { gain: 0.5, freqEnd: 45, attack: 0.001 });
    },
    saw()     { if (!ok('saw', 90)) return; noise(0.08, { type: 'highpass', freq: 3500, gain: 0.15 }); tone(900, 0.06, { type: 'sawtooth', gain: 0.04, freqEnd: 600 }); },
    launch()  { if (!ok('launch', 80)) return; noise(0.12, { freq: 600, freqEnd: 200, gain: 0.3 }); tone(120, 0.1, { gain: 0.2, freqEnd: 60 }); },
    harpoon() { if (!ok('harpoon', 80)) return; tone(700, 0.15, { type: 'triangle', gain: 0.15, freqEnd: 250 }); noise(0.06, { type: 'highpass', freq: 3000, gain: 0.12 }); },
    // 무기 장착: "찰-칵" (금속 미끄러짐 → 걸쇠 잠김) + 짧은 확인음
    equip() {
      if (!ok()) return;
      // 찰: 금속이 미끄러지는 소리
      noise(0.08, { type: 'bandpass', freq: 2400, freqEnd: 4200, q: 4, gain: 0.7, attack: 0.002 });
      tone(1250, 0.05, { type: 'square', gain: 0.12, freqEnd: 1600 });
      // 칵: 걸쇠가 딱 걸리며 잠김
      const d = 0.12;
      noise(0.03, { type: 'highpass', freq: 1500, gain: 0.9, attack: 0.001, delay: d });
      noise(0.09, { type: 'bandpass', freq: 1800, q: 12, gain: 0.9, attack: 0.001, delay: d });
      tone(950, 0.06, { type: 'square', gain: 0.25, freqEnd: 480, attack: 0.001, delay: d });
      tone(170, 0.12, { gain: 0.65, freqEnd: 60, attack: 0.001, delay: d });
      // 확인음
      tone(880, 0.09, { type: 'triangle', gain: 0.1, delay: 0.28 });
      tone(1320, 0.14, { type: 'triangle', gain: 0.1, delay: 0.34 });
    },
    flame()   { if (!ok('flame', 110)) return; noise(0.16, { freq: 900, freqEnd: 400, gain: 0.18 }); },
    freeze()  { if (!ok('freeze', 70)) return; tone(1800, 0.12, { type: 'sine', gain: 0.1, freqEnd: 2600 }); noise(0.08, { type: 'highpass', freq: 5000, gain: 0.1 }); },
    shatter() { if (!ok('shatter', 50)) return; noise(0.25, { type: 'highpass', freq: 3000, gain: 0.35 }); tone(2400, 0.1, { type: 'triangle', gain: 0.1, freqEnd: 1200 }); },
    siren()   { if (!ok()) return; for (let i = 0; i < 3; i++) tone(500, 0.35, { type: 'sawtooth', gain: 0.07, freqEnd: 900, delay: i * 0.38 }); },
    jet()     { if (!ok()) return; noise(1.6, { type: 'bandpass', freq: 400, freqEnd: 2400, q: 0.7, gain: 0.35, attack: 0.5 }); },
    clear()  { if (!ok()) return; [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.5 : 0.16, { type: 'square', gain: 0.13, delay: i * 0.12 })); },
    start()  { if (!ok()) return; tone(220, 0.35, { type: 'sawtooth', gain: 0.1, freqEnd: 440 }); },
    buy()    { if (!ok()) return; tone(880, 0.08, { type: 'square', gain: 0.12 }); tone(1320, 0.12, { type: 'square', gain: 0.12, delay: 0.06 }); },
    deny()   { if (!ok()) return; tone(150, 0.18, { type: 'square', gain: 0.14 }); },
    carExplode() { if (!ok()) return; noise(1.4, { freq: 1200, freqEnd: 40, gain: 1 }); tone(55, 1, { gain: 0.7, freqEnd: 20 }); },
    over()   { if (!ok()) return; [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, { type: 'triangle', gain: 0.18, delay: i * 0.22 })); },
  };
})();
