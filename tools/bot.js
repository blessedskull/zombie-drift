// 사용법: node tools/bot.js   (환경변수 GAMES=판수, MAX_MIN=판당 최대 분)
// Zombie Drift 자동 플레이 봇: 키 입력만으로 플레이 (상태 조작 없음)
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const GAMES = +(process.env.GAMES || 3), MAX_MIN = +(process.env.MAX_MIN || 15);

function runGame(seed) {
  const ctx2d = new Proxy({}, { get: (t, k) => k in t ? t[k] : (k === 'createRadialGradient' || k === 'createLinearGradient') ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}, set: (t, k, v) => (t[k] = v, true) });
  const mkCanvas = () => ({ width: 0, height: 0, style: {}, getContext: () => ctx2d, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0 }) });
  const listeners = {}; let raf = null; let now = 1000;
  // 시드 고정 난수
  let s = seed >>> 0; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const M = Object.create(Math); M.random = rnd;
  const g = { console, Math: M, performance: { now: () => now }, localStorage: { getItem: () => null, setItem() {} }, innerWidth: 450, innerHeight: 900, devicePixelRatio: 1,
    document: { getElementById: mkCanvas, createElement: mkCanvas }, addEventListener: (t, f) => (listeners[t] = f), requestAnimationFrame: (f) => (raf = f) };
  vm.createContext(g); vm.runInContext('var window=globalThis', g);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  for (const m of html.matchAll(/src="([^"]+)"/g)) vm.runInContext(fs.readFileSync(path.join(root, m[1]), 'utf8'), g, { filename: m[1] });
  vm.runInContext('render = function(){}', g);   // 렌더 생략 (속도)
  const R = (c) => vm.runInContext(c, g);
  listeners.keydown({ code: 'Enter', preventDefault() {} });

  // 봇 두뇌: 게임 상태를 읽고 키만 누름
  R(`var BOT = { mode: 'hunt', retreatT: 0 };
  function botThink() {
    const c = car, W = WORLD;
    const sp = Math.hypot(c.vx, c.vy);
    const hpF = c.hp / S.maxHp;
    let tx = null, ty = null;
    const dist = (o) => Math.hypot(o.x - c.x, o.y - c.y);

    // 가까이 붙은 위험 (느릴 때 둘러싸이면 맞음)
    let near = 0, eliteNear = null;
    for (const z of zombies) { if (z.dead) continue; const d = dist(z); if (d < 110) near++; if (ZT[z.type].elite && d < 260) eliteNear = z; }

    // 1) 체력 낮으면 수리키트
    if (hpF < 0.5) {
      let best = null, bd = 1e9;
      for (const p of pickups) if (p.kind === 'repair') { const d = dist(p); if (d < bd) { bd = d; best = p; } }
      if (best) { tx = best.x; ty = best.y; }
    }
    // 2) 무기 상자 (빈 슬롯 또는 같은 무기)
    if (tx === null) {
      let best = null, bd = 900;
      for (const p of pickups) if (p.kind === 'weapon' && (Object.keys(c.weapons).length < MAX_WEAPON_SLOTS || c.weapons[p.weapon])) { const d = dist(p); if (d < bd) { bd = d; best = p; } }
      if (best) { tx = best.x; ty = best.y; }
    }
    // 3) 사냥: 밀집도 높은 좀비 무리 (탱크/정예는 고속일 때만, 부머는 회피)
    if (tx === null) {
      let best = null, bs = -1;
      for (let i = 0; i < zombies.length; i += 2) {
        const z = zombies[i]; if (z.dead) continue;
        const d = dist(z); if (d < 140 || d > 1400) continue;
        if (z.type === 'bloater' && d < 400) continue;
        if (ZT[z.type].elite && (hpF < 0.6 || sp < 300)) continue;
        let dens = 0;
        for (let j = 0; j < zombies.length; j += 3) { const o = zombies[j]; if (Math.abs(o.x - z.x) < 90 && Math.abs(o.y - z.y) < 90) dens++; }
        const score = (dens + (z.carry ? 4 : 0)) / (d + 200);
        if (score > bs) { bs = score; best = z; }
      }
      if (best) { tx = best.x + best.vx * 0.3; ty = best.y + best.vy * 0.3; }
      else { tx = W / 2; ty = W / 2; }
    }
    // 정예에 붙었는데 느리면 도망
    if (eliteNear && sp < 280) { tx = c.x - (eliteNear.x - c.x) * 3; ty = c.y - (eliteNear.y - c.y) * 3; }

    // 벽 회피: 진행 방향 앞쪽이 벽이면 중앙 쪽으로 보정
    const look = 120 + sp * 0.5;
    const ax = c.x + Math.cos(c.a) * look, ay = c.y + Math.sin(c.a) * look;
    if (ax < 120 || ay < 120 || ax > W - 120 || ay > W - 120) { tx = W / 2; ty = W / 2; }

    let diff = Math.atan2(ty - c.y, tx - c.x) - c.a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    keys.ArrowLeft = diff < -0.08; keys.ArrowRight = diff > 0.08;
    keys.ArrowUp = true;
    // 급선회는 드리프트(짧게), 둘러싸였는데 느리면 계속 가속
    keys.Space = Math.abs(diff) > 1.3 && sp > 260 && near < 3;
    keys.ArrowDown = false;
  }`);

  const DT = 1000 / 60;
  let frames = 0, maxFrames = MAX_MIN * 60 * 60;
  raf(now);
  while (frames < maxFrames) {
    if (frames % 3 === 0) R('if (state === "play") botThink()');
    now += DT; raf(now); frames++;
    if (frames % 120 === 0 && R('state') === 'over') break;
  }
  const r = JSON.parse(R(`JSON.stringify({ state, phase: stats.phase, kills: stats.totalKills, level: stats.level, maxCombo: stats.maxCombo, time: Math.round(stats.time), weapons: Object.keys(car.weapons), hp: Math.round(car.hp) })`));
  return r;
}

const results = [];
for (let i = 0; i < GAMES; i++) {
  const r = runGame(1234 + i * 7919);
  results.push(r);
  const m = Math.floor(r.time / 60), sec = r.time % 60;
  console.log(`게임 ${i + 1}: ${r.state === 'over' ? '사망' : '시간종료'}  PHASE ${r.phase}  처치 ${r.kills}  Lv.${r.level}  최대콤보 ${r.maxCombo}  생존 ${m}:${String(sec).padStart(2, '0')}`);
}
const best = results.reduce((a, b) => (b.phase > a.phase || (b.phase === a.phase && b.kills > a.kills) ? b : a));
console.log(`\n최고: PHASE ${best.phase}, 처치 ${best.kills}`);
