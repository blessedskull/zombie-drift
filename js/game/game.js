'use strict';
// =====================================================================
//  게임 상태 / 진행 (페이즈, 레벨업, 입력 처리)
// =====================================================================
// state: title | play | pause | over
let state = 'title';
let car, zombies, corpses, projectiles, particles, smokes, texts, pickups, cam, stats, upgrades, S;
let shake = 0, overAt = 0;
let best = +(localStorage.getItem('zd_best_phase') || 0);

function newGame(startPlaying = true) {
  genWorld(Math.floor(Math.random() * 1e9));
  upgrades = { engine: 0, trans: 0, bumper: 0, tire: 0 };
  S = carStats(upgrades);
  car = {
    x: WORLD / 2, y: WORLD / 2, vx: 0, vy: 0, a: -Math.PI / 2, steer: 0,
    len: CAR_BASE.len, wid: CAR_BASE.wid, scale: 1, hp: S.maxHp,
    drifting: false, braking: false, dead: false, deadT: 0, hurtT: 0, skidPrev: null,
    driftHold: 0, spinK: 0, spinDir: 0, av: 0, bumpT: 0,
    weapons: {}, wT: {}, wLeft: {}, sawRot: 0, poisonDist: 0,   // 장착 무기 { id: 레벨 } / 무기별 재발사 타이머
  };
  particles = []; smokes = []; texts = []; blasts = []; strikes = []; xpOrbs = []; shots = []; puddles = [];
  cam = { x: car.x, y: car.y, zoom: CAM_ZOOM };
  stats = {
    level: 1, xp: 0, totalKills: 0, time: 0,
    phase: 0, phaseKills: 0, quota: 0,
    combo: 0, comboT: 0, maxCombo: 0,
    hordeT: 0, banner: null, sub: null,
  };
  shake = 0;
  zombies = []; corpses = []; projectiles = []; pickups = [];
  startPhase(1);
  const target = PHASE.population(1);
  for (let guard = 0; zombies.length < target && guard < 200; guard++) spawnHorde();
  state = startPlaying ? 'play' : 'title';
}

// 페이즈 시작/전환: 게임은 멈추지 않음. 기존 좀비/시체/차 상태는 그대로 두고
// 목표치만 갱신 → 이후 스폰되는 좀비부터 새 페이즈 설정(체력/속도/종류)이 적용됨
function startPhase(p) {
  stats.phase = p;
  stats.quota = PHASE.quota(p);
  stats.hordeT = 0;   // 새 페이즈 좀비 즉시 리젠 시작
  spawnElite();   // 페이즈마다 정예 좀비 1마리
  banner(`PHASE ${p}`, '#ffd34d', PHASE.newType[p] ? `새로운 좀비: ${PHASE.newType[p]} · 정예 출현!` : `정예 좀비 출현! · 목표 ${stats.quota}마리`);
  if (p === 1) sfx.start(); else sfx.clear();
}

function onKey(code) {
  sfx.init();   // 브라우저 정책: 사용자 입력 시점에 오디오 시작
  if (code === 'KeyM') { sfx.toggleMute(); return; }
  if (state === 'title' && (code === 'Enter' || code === 'Space')) newGame(true);
  else if (state === 'over' && (code === 'Enter' || code === 'Space') && performance.now() - overAt > 800) newGame(true);
  else if (state === 'play' && (code === 'KeyP' || code === 'Escape')) state = 'pause';
  else if (state === 'pause' && (code === 'KeyP' || code === 'Escape' || code === 'Enter')) state = 'play';
}

function onClick(x, y) {
  sfx.init();
  if (state === 'play') {
    for (const b of hudButtons()) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.id === 'pause') state = 'pause'; else sfx.toggleMute();
        return;
      }
    }
    return;
  }
  if (state === 'title' || state === 'over' || state === 'pause') { onKey('Enter'); return; }
}

// ---------- 경험치 / 레벨업 ----------
function gainXp(v) {
  if (car.dead) return;
  stats.xp += v;
  while (stats.xp >= xpNeed(stats.level)) {
    stats.xp -= xpNeed(stats.level);
    levelUp();
  }
}

// 레벨업: 엔진/미션/범퍼/타이어 모두 +1
// 레벨에 맞춰 차체 크기(충돌 범위 포함) 갱신
function applyCarLook() {
  car.scale = carScaleFor(stats.level);
  car.len = CAR_BASE.len * car.scale;
  car.wid = CAR_BASE.wid * car.scale;
}

function levelUp() {
  stats.level++;
  for (const id of UPGRADE_IDS) upgrades[id]++;
  const oldMax = S.maxHp;
  S = carStats(upgrades);
  car.hp = Math.min(S.maxHp, car.hp + (S.maxHp - oldMax) + S.maxHp * 0.15);   // 늘어난 내구도 + 15% 수리
  stats.levelFx = 1;
  applyCarLook();
  floatText(car.x, car.y - 60, `LEVEL UP! Lv.${stats.level}`, '#4fc3ff', 24);
  floatText(car.x, car.y - 36, '모든 능력치 +1', '#d8f3ff', 15);
  for (let i = 0; i < 30; i++) {
    const a = rand(Math.PI * 2), s = rand(100, 320);
    particles.push({ x: car.x, y: car.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), max: 0.7, size: rand(2, 5), color: Math.random() < 0.5 ? '#4fc3ff' : '#d8f3ff' });
  }
  sfx.levelUp();
}

function banner(txt, color = '#ffd34d', sub = null) { stats.banner = { txt, color, sub, t: 2.8 }; }

