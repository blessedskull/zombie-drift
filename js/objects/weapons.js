'use strict';
// =====================================================================
//  객체: 차량 장착 무기 (머신건 / 톱니바퀴 / 유탄 / 독극물 / 작살 / 화염방사기 / 아이스건)
//  최대 MAX_WEAPON_SLOTS 개 장착, 각각 WEAPON_DURATION 초 후 해제
//  car.weapons[id] = 레벨(중첩 획득 수). 장착 수 = weaponMounts, 파워 = weaponPower
// =====================================================================
let shots = [];     // 플레이어 발사체 (bullet / shell / harpoon / ice)
let puddles = [];   // 독극물 웅덩이
const MAX_PUDDLES = 160;

// ---------- 획득 ----------
// 같은 무기 → 중첩(장착 수/파워 증가) + 시간 초기화
// 다른 무기 → 빈 슬롯이 있을 때만 장착. 슬롯이 가득 차면 false (상자는 바닥에 남음)
function addWeapon(id) {
  const w = WEAPONS[id];
  const prev = car.weapons[id] || 0;
  if (!prev && equippedCount() >= MAX_WEAPON_SLOTS) return false;
  const lv = prev + 1;
  car.weapons[id] = lv;
  car.wLeft[id] = WEAPON_DURATION;
  if (!(car.wT[id] > 0)) car.wT[id] = 0.3;
  let msg;
  if (prev === 0) msg = `${w.name} 장착! (${WEAPON_DURATION}초)`;
  else if (weaponMounts(id, lv) > weaponMounts(id, prev)) msg = `${w.name} ${weaponMounts(id, lv)}개 장착`;
  else msg = `${w.name} 파워 x${weaponPower(id, lv).toFixed(1)}`;
  floatText(car.x, car.y - 50, msg, w.color, 20);
  for (let i = 0; i < 20; i++) {
    const a = rand(Math.PI * 2), s = rand(80, 260);
    particles.push({ x: car.x, y: car.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.6), max: 0.6, size: rand(2, 4), color: w.color });
  }
  sfx.equip();
  return true;
}

function equippedCount() { return Object.keys(car.weapons).length; }

// 장착 시간 만료 → 해제
function removeWeapon(id) {
  delete car.weapons[id]; delete car.wT[id]; delete car.wLeft[id];
  floatText(car.x, car.y - 50, `${WEAPONS[id].name} 해제`, '#9aa3b2', 17);
  sfx.deny();
}

// ---------- 장착 위치 (차 로컬 좌표: +x 앞, +y 오른쪽) ----------
function mountPoints(id, n) {
  const F = CAR_BASE.len / 2;   // 차 로컬(기본 크기) 좌표. toWorld 에서 차 크기 배율 적용
  switch (id) {
    case 'machinegun': return [[F - 6, 0, 0], [F - 6, -7, -0.1], [F - 6, 7, 0.1]].slice(0, n);
    case 'saw':        return n === 1 ? [[F + 9, 0]] : [[F + 8, -9], [F + 8, 9]];
    case 'grenade':    return [[-3, 0, 0], [-3, -7, -0.35], [-3, 7, 0.35]].slice(0, n);
    case 'poison':     return [[-F - 3, 0], [-F - 3, -11], [-F - 3, 11]].slice(0, n);   // 차 뒤쪽 분사구
    case 'harpoon':    return n === 1 ? [[-12, 0]] : [[-12, -5], [-12, 5]];
    case 'flamer':     return n === 1 ? [[F - 2, 0, 0]] : [[F - 2, -6, -0.15], [F - 2, 6, 0.15]];
    case 'ice':        return n === 1 ? [[F - 14, 0, 0]] : [[F - 14, -6, -0.05], [F - 14, 6, 0.05]];
  }
  return [];
}
function toWorld(lx, ly) {
  const fx = Math.cos(car.a), fy = Math.sin(car.a);
  const k = car.scale || 1; lx *= k; ly *= k;
  return [car.x + fx * lx - fy * ly, car.y + fy * lx + fx * ly];
}

// 차 앞쪽 원뿔(cosCone) 안, range 이내에서 가장 가까운 좀비
function findTarget(x, y, cosCone, range) {
  const fx = Math.cos(car.a), fy = Math.sin(car.a);
  let best = null, bd = range * range;
  for (const z of zombies) {
    if (z.dead) continue;
    const dx = z.x - x, dy = z.y - y;
    const d2 = dx * dx + dy * dy;
    if (d2 > bd) continue;
    const d = Math.sqrt(d2) || 1;
    if ((dx * fx + dy * fy) / d < cosCone) continue;
    best = z; bd = d2;
  }
  return best;
}

// ---------- 업데이트 ----------
function updateWeapons(dt) {
  const c = car;
  if (!c.dead) {
    for (const id of WEAPON_IDS) {
      const lv = c.weapons[id];
      if (!lv) continue;
      c.wLeft[id] -= dt;
      if (c.wLeft[id] <= 0) { removeWeapon(id); continue; }
      const n = weaponMounts(id, lv), pw = weaponPower(id, lv), w = WEAPONS[id];
      if (id === 'saw') { updateSaw(n, pw, w); continue; }
      if (id === 'poison') { updatePoisonTrail(n, pw, w, dt); continue; }
      if (id === 'flamer' || id === 'ice') { updateSpray(id, n, pw, w, dt); continue; }
      c.wT[id] -= dt;
      if (c.wT[id] > 0) continue;
      const fired = fireWeapon(id, n, pw, w);
      // 쏠 대상이 없으면 짧게 대기 후 재확인
      c.wT[id] = fired ? w.interval / (id === 'machinegun' ? 1 : Math.sqrt(pw)) : 0.15;
    }
    c.sawRot = (c.sawRot || 0) + dt * 28;
  }
  updateShots(dt);
  updatePuddles(dt);
}

function fireWeapon(id, n, pw, w) {
  const c = car;
  const pts = mountPoints(id, n);
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  if (id === 'machinegun') {
    const tgt = findTarget(c.x, c.y, 0.9, w.range);
    if (!tgt) return false;
    for (const [lx, ly, da] of pts) {
      const [x, y] = toWorld(lx, ly);
      const a = Math.atan2(tgt.y - y, tgt.x - x) + da * 0.4 + rand(-0.04, 0.04);
      shots.push({ kind: 'bullet', x, y, vx: Math.cos(a) * w.speed + c.vx, vy: Math.sin(a) * w.speed + c.vy, life: w.life, dmg: w.dmg * pw });
      const [mx, my] = toWorld(lx + 15, ly);
      blasts.push({ kind: 'muzzle', x: mx, y: my, ang: a, r: 9, life: 0.06, max: 0.06 });
    }
    sfx.shoot();
    return true;
  }
  if (id === 'grenade') {
    const tgt = findTarget(c.x, c.y, 0.5, w.range);
    if (!tgt) return false;
    for (const [lx, ly, da] of pts) {
      const [x, y] = toWorld(lx, ly);
      // 목표 지점 기준으로 좌우로 퍼지게 착탄
      const side = da * 160;
      const tx = tgt.x + tgt.vx * w.flight - fy * side, ty = tgt.y + tgt.vy * w.flight + fx * side;
      shots.push({ kind: 'shell', x, y, x0: x, y0: y, tx, ty, t: 0, dur: w.flight, dmg: w.dmg * pw, radius: w.radius * (1 + (pw - 1) * 0.3) });
    }
    sfx.launch();
    return true;
  }
  if (id === 'harpoon') {
    const tgt = findTarget(c.x, c.y, 0.7, w.range);
    if (!tgt) return false;
    for (const [lx, ly] of pts) {
      const [x, y] = toWorld(lx, ly);
      const a = Math.atan2(tgt.y - y, tgt.x - x);   // 직선으로 정확히 발사
      // 맵 끝(울타리)에 닿을 때까지 날아가며 경로상의 모든 좀비를 관통
      shots.push({ kind: 'harpoon', x, y, vx: Math.cos(a) * w.speed, vy: Math.sin(a) * w.speed, life: 99,
        dmg: w.dmg * pw, hit: new Set() });
    }
    sfx.harpoon();
    return true;
  }
  return false;
}

// 톱니바퀴: 닿는 좀비를 지속적으로 갈아버림 (속도 무관)
function updateSaw(n, pw, w) {
  const c = car;
  const r = w.radius * (1 + (pw - 1) * 0.25) * (car.scale || 1);
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  for (const [lx, ly] of mountPoints('saw', n)) {
    const [sx, sy] = toWorld(lx, ly);
    for (const z of zombies) {
      if (z.dead || z.sawCd > 0) continue;
      const dx = z.x - sx, dy = z.y - sy, rr = r + z.r;
      if (dx * dx + dy * dy > rr * rr) continue;
      z.sawCd = w.tick;
      // 살짝 옆으로 밀어냄 (멀리 튕기지 않아 계속 갈림). 죽으면 옆으로 날아감
      const side = (dx * -fy + dy * fx) >= 0 ? 1 : -1;
      const kvx = fx * 200 + -fy * side * 260, kvy = fy * 200 + fx * side * 260;
      hurtZombie(z, w.dmg * pw, kvx, kvy, 0, false, true);   // 톱니로 죽으면 반으로 잘림
      z.stun = Math.max(z.stun, 0.15);   // 갈리는 동안 공격 불가
      bloodDecal(z.x, z.y, kvx, kvy, false);
      for (let i = 0; i < 5; i++) particles.push({ x: sx + dx * 0.5, y: sy + dy * 0.5, vx: rand(-200, 200), vy: rand(-200, 200), life: 0.3, max: 0.3, size: rand(2, 4), color: Math.random() < 0.5 ? '#ffe08a' : '#8a1414', glow: Math.random() < 0.5 });
      sfx.saw();
    }
  }
}

// 독극물: 차가 지나간 자리에 일정 거리마다 웅덩이를 뿌림 (장착 수 = 줄 수, 파워 = 크기/지속/피해)
function updatePoisonTrail(n, pw, w, dt) {
  const c = car;
  const sp = Math.hypot(c.vx, c.vy);
  if (sp < 30) return;
  c.poisonDist += sp * dt;
  if (c.poisonDist < w.spacing) return;
  c.poisonDist = 0;
  const r = w.radius * (1 + (pw - 1) * 0.35);
  for (const [lx, ly] of mountPoints('poison', n)) {
    const [x, y] = toWorld(lx - 6, ly * 1.6);
    puddles.push({ x: x + rand(-4, 4), y: y + rand(-4, 4), r: r * rand(0.85, 1.15), life: w.life * pw, max: w.life * pw, seed: rand(10), dps: w.dps * pw });
  }
  if (puddles.length > MAX_PUDDLES) puddles.splice(0, puddles.length - MAX_PUDDLES);
}

// 분사형 무기 (화염방사기 / 아이스건): 차 앞으로 길게 뻗는 줄기
// 줄기 영역 = 앞 방향 0~range, 폭은 거리에 따라 넓어짐 (width + 거리 * spread)
const SPRAY_FX = {
  flamer: { colors: ['#ffd24a', '#ff8a2a', '#ff5a1f', '#c23a10'], size: [4, 10] },
  ice:    { colors: ['#ffffff', '#e8f8ff', '#9ee8ff', '#6fc8f0'],  size: [3, 8] },
};
function updateSpray(id, n, pw, w, dt) {
  const c = car;
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  const range = w.range * (1 + (pw - 1) * 0.25);
  const half = (lx) => w.width + lx * w.spread + (n >= 2 ? 8 : 0);   // 거리별 줄기 반폭
  const F = c.len / 2;

  // 줄기 안에 좀비가 있을 때만 분사
  const inStream = (z) => {
    const dx = z.x - c.x, dy = z.y - c.y;
    const lx = dx * fx + dy * fy - F, ly = dx * -fy + dy * fx;
    return lx > -z.r && lx < range + z.r && Math.abs(ly) < half(Math.max(0, lx)) + z.r;
  };
  let any = false;
  for (const z of zombies) if (!z.dead && inStream(z)) { any = true; break; }
  c.sprayOn = c.sprayOn || {};
  c.sprayOn[id] = any;
  if (!any) return;

  // 파티클: 빠르고 오래 날아가 줄기가 range 까지 길게 뻗어 보이게
  const fxc = SPRAY_FX[id];
  const speed = range / 0.42;
  for (const [lx, ly, da] of mountPoints(id, n)) {
    const [x, y] = toWorld(lx + 4, ly);
    for (let i = 0; i < 4; i++) {
      const ang = c.a + da * 0.3 + rand(-0.09, 0.09), sp = speed * rand(0.8, 1.05);
      particles.push({ x, y, vx: Math.cos(ang) * sp + c.vx, vy: Math.sin(ang) * sp + c.vy, life: rand(0.3, 0.45), max: 0.45,
        size: rand(fxc.size[0], fxc.size[1]), color: fxc.colors[randInt(0, 3)], grow: true, glow: true });
    }
  }
  if (id === 'flamer') sfx.flame(); else sfx.freeze();

  c.sprayT = c.sprayT || {};
  c.sprayT[id] = (c.sprayT[id] || 0) - dt;
  if (c.sprayT[id] > 0) return;
  c.sprayT[id] = w.tick;
  for (const z of zombies) {
    if (z.dead || !inStream(z)) continue;
    if (id === 'flamer') {
      z.burnT = w.burn * pw;
      if (z.freezeT > 0) z.freezeT = 0;   // 불은 얼음을 녹임
      hurtZombie(z, w.dmg * pw, fx * 90, fy * 90);
    } else {
      if (!hurtZombie(z, w.dmg * pw, fx * 40, fy * 40)) {
        z.freezeT = Math.max(z.freezeT, w.freeze * pw * (ZT[z.type].elite ? 0.35 : 1));
        z.burnT = 0;
      }
    }
  }
}

function explodeAt(x, y, radius, dmg) {
  shake = Math.min(18, shake + 5);
  sfx.boom();
  spawnExplosion(x, y, radius);
  const sc = gc.createRadialGradient(x, y, 0, x, y, radius * 0.6);   // 그을음
  sc.addColorStop(0, 'rgba(10,6,3,0.6)'); sc.addColorStop(1, 'rgba(10,6,3,0)');
  gc.fillStyle = sc;
  gc.beginPath(); gc.arc(x, y, radius * 0.6, 0, Math.PI * 2); gc.fill();
  for (const z of zombies) {
    if (z.dead) continue;
    const dx = z.x - x, dy = z.y - y, d = Math.hypot(dx, dy) || 1;
    if (d > radius + z.r) continue;
    const k = 1 - Math.min(1, d / (radius + z.r)) * 0.5;
    hurtZombie(z, dmg * k, (dx / d) * 420, (dy / d) * 420, 1, d < radius * 0.4);
  }
}

function updateShots(dt) {
  for (const s of shots) {
    if (s.kind === 'shell' || s.kind === 'goo') {
      // 포물선 비행 → 착탄
      s.t += dt;
      const k = Math.min(1, s.t / s.dur);
      s.x = lerp(s.x0, s.tx, k); s.y = lerp(s.y0, s.ty, k);
      s.h = Math.sin(k * Math.PI) * (s.kind === 'shell' ? 60 : 40);
      if (Math.random() < 0.7) smokes.push({ x: s.x, y: s.y - s.h, vx: rand(-10, 10), vy: rand(-10, 10), r: rand(4, 7), life: 0.5, max: 0.5 });
      if (k >= 1) {
        s.dead = true;
        if (s.kind === 'shell') explodeAt(s.x, s.y, s.radius, s.dmg);
        else {
          puddles.push({ x: s.x, y: s.y, r: s.radius, life: s.life, max: s.life, seed: rand(10) });
          for (let i = 0; i < 10; i++) particles.push({ x: s.x, y: s.y, vx: rand(-150, 150), vy: rand(-150, 150), life: 0.4, max: 0.4, size: rand(2, 5), color: '#9be04a' });
        }
      }
      continue;
    }
    const px = s.x, py = s.y;
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
    if (s.kind === 'harpoon') { updateHarpoon(s, px, py); continue; }
    if (s.life <= 0 || insideObstacle(s.x, s.y, 0)) { s.dead = true; continue; }
    for (const z of zombies) {
      if (z.dead) continue;
      const dx = z.x - s.x, dy = z.y - s.y, rr = z.r + 3;
      if (dx > rr || dx < -rr || dy > rr || dy < -rr || dx * dx + dy * dy > rr * rr) continue;
      if (s.kind === 'ice') {
        const killed = hurtZombie(z, s.dmg, s.vx * 0.2, s.vy * 0.2);
        sfx.wHit(false);
        if (!killed) { z.freezeT = s.freeze * (ZT[z.type].elite ? 0.35 : 1); z.burnT = 0; }
        for (let i = 0; i < 8; i++) particles.push({ x: s.x, y: s.y, vx: rand(-150, 150), vy: rand(-150, 150), life: 0.35, max: 0.35, size: rand(2, 4), color: '#c8f0ff' });
        s.dead = true;
        break;
      }
      if (s.kind === 'bullet') {
        hurtZombie(z, s.dmg, s.vx * 0.5, s.vy * 0.5);
        sfx.wHit(false);
        blasts.push({ kind: 'spark', x: s.x, y: s.y, r: 10, life: 0.08, max: 0.08 });
        for (let i = 0; i < 6; i++) particles.push({ x: s.x, y: s.y, vx: s.vx * 0.1 + rand(-160, 160), vy: s.vy * 0.1 + rand(-160, 160), life: 0.25, max: 0.25, size: rand(2, 4), color: '#9a1010' });
        for (let i = 0; i < 3; i++) particles.push({ x: s.x, y: s.y, vx: rand(-220, 220), vy: rand(-220, 220), life: 0.15, max: 0.15, size: 2.5, color: '#ffe08a', glow: true });
        s.dead = true;
        break;
      }
    }
  }
  shots = shots.filter((s) => !s.dead);
}

// 작살: 이번 프레임 이동 선분(px,py → s.x,s.y)에 걸친 모든 좀비에게 1회씩 피해
function updateHarpoon(s, px, py) {
  const segX = s.x - px, segY = s.y - py, segL2 = segX * segX + segY * segY || 1;
  const sp = Math.hypot(s.vx, s.vy) || 1;
  for (const z of zombies) {
    if (z.dead || s.hit.has(z)) continue;
    const t = clamp(((z.x - px) * segX + (z.y - py) * segY) / segL2, 0, 1);
    const qx = px + segX * t - z.x, qy = py + segY * t - z.y, rr = z.r + 4;
    if (qx * qx + qy * qy > rr * rr) continue;
    s.hit.add(z);
    hurtZombie(z, s.dmg, (s.vx / sp) * 520, (s.vy / sp) * 520, 0.9);
    sfx.wHit(true);
    bloodDecal(z.x, z.y, s.vx, s.vy, false);
    for (let i = 0; i < 6; i++) particles.push({ x: z.x, y: z.y, vx: s.vx * 0.15 + rand(-120, 120), vy: s.vy * 0.15 + rand(-120, 120), life: 0.3, max: 0.3, size: rand(2, 4), color: '#8a1414' });
  }
  // 맵 끝(울타리)에 닿으면 꽂히며 소멸
  if (s.x < 0 || s.y < 0 || s.x > WORLD || s.y > WORLD) {
    s.dead = true;
    const ex = clamp(s.x, 2, WORLD - 2), ey = clamp(s.y, 2, WORLD - 2);
    for (let i = 0; i < 8; i++) particles.push({ x: ex, y: ey, vx: rand(-160, 160), vy: rand(-160, 160), life: 0.3, max: 0.3, size: rand(1.5, 3), color: '#ffd27a' });
  }
}

function updatePuddles(dt) {
  for (const p of puddles) {
    p.life -= dt;
    for (const z of zombies) {
      const dx = z.x - p.x, dy = z.y - p.y, rr = p.r + z.r * 0.5;
      if (dx * dx + dy * dy < rr * rr && !z.dead) {   // 중독: 지속시간 갱신, 더 센 독으로 덮어씀
        z.poisonDps = z.poisonT > 0 ? Math.max(z.poisonDps, p.dps) : p.dps;
        z.poisonT = WEAPONS.poison.duration;
      }
    }
  }
  puddles = puddles.filter((p) => p.life > 0);
}

// ---------- 렌더 ----------
// 독극물 웅덩이: 보라/형광 초록 독액 + 끓어오르는 거품
function drawPuddle(p) {
  const a = clamp(p.life / p.max, 0, 1) * 0.6 + 0.15;
  const gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
  gr.addColorStop(0, `rgba(150,255,80,${a * 0.55})`); gr.addColorStop(0.6, `rgba(140,60,200,${a * 0.5})`); gr.addColorStop(1, 'rgba(90,30,140,0)');
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.85, p.seed, 0, Math.PI * 2); ctx.fill();
  const t = performance.now() / 300 + p.seed * 10;
  for (let i = 0; i < 3; i++) {
    const bx = p.x + Math.cos(p.seed * 7 + i * 2.1) * p.r * 0.45, by = p.y + Math.sin(p.seed * 5 + i * 2.1) * p.r * 0.4;
    const br = 2 + ((t + i) % 1) * 4;
    ctx.strokeStyle = `rgba(200,255,140,${a * (1 - ((t + i) % 1))})`; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawShot(s) {
  if (s.kind === 'bullet') {
    // 예광탄: 발광 후광 + 밝은 심
    const sp = Math.hypot(s.vx, s.vy) || 1, tx = s.x - (s.vx / sp) * 28, ty = s.y - (s.vy / sp) * 28;
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,170,50,0.45)'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.restore();
  } else if (s.kind === 'shell' || s.kind === 'goo') {
    const hy = s.y - (s.h || 0);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(s.x, s.y, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
    const gr = ctx.createRadialGradient(s.x - 2, hy - 2, 0, s.x, hy, 8);
    gr.addColorStop(0, '#8a8a80'); gr.addColorStop(1, '#1e1e1a');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(s.x, hy, 7.5, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,140,40,0.85)'; ctx.beginPath(); ctx.arc(s.x, hy, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (s.kind === 'ice') {
    const sp = Math.hypot(s.vx, s.vy) || 1;
    ctx.strokeStyle = 'rgba(158,232,255,0.5)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(s.x - (s.vx / sp) * 18, s.y - (s.vy / sp) * 18); ctx.stroke();
    ctx.fillStyle = '#e8f8ff'; ctx.beginPath(); ctx.arc(s.x, s.y, 4, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === 'harpoon') {
    // 꼬리 궤적 + 작살 촉
    const sp = Math.hypot(s.vx, s.vy) || 1;
    const tx = s.x - (s.vx / sp) * 90, ty = s.y - (s.vy / sp) * 90;
    const grad = ctx.createLinearGradient(tx, ty, s.x, s.y);
    grad.addColorStop(0, 'rgba(143,216,255,0)'); grad.addColorStop(1, 'rgba(143,216,255,0.6)');
    ctx.strokeStyle = grad; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(s.x, s.y); ctx.stroke();
    const a = Math.atan2(s.vy, s.vx);
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a);
    ctx.fillStyle = '#8fd8ff'; ctx.fillRect(-16, -1.5, 16, 3);
    ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-2, -5); ctx.lineTo(-2, 5); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// 차 위의 무기 모양 (drawCar 의 회전된 좌표계 안에서 호출)
function drawWeaponMounts(c) {
  for (const id of WEAPON_IDS) {
    const lv = c.weapons[id];
    if (!lv) continue;
    const n = weaponMounts(id, lv), w = WEAPONS[id];
    const big = weaponPower(id, lv) > 1;
    for (const [lx, ly, da = 0] of mountPoints(id, n)) {
      ctx.save(); ctx.translate(lx, ly); ctx.rotate(da * 0.5);
      if (id === 'machinegun') {
        ctx.fillStyle = '#333'; ctx.fillRect(-4, -3, 8, 6);
        ctx.fillStyle = big ? '#ffd34d' : '#888'; ctx.fillRect(2, -1.5, 12, 3);
      } else if (id === 'saw') {
        const r = w.radius * (1 + (weaponPower(id, lv) - 1) * 0.25);
        ctx.rotate(c.sawRot || 0);
        ctx.fillStyle = big ? '#e8e8f0' : '#b8bcc6';
        ctx.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? r : r * 0.78; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#555'; ctx.beginPath(); ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
      } else if (id === 'grenade') {
        ctx.fillStyle = '#3d4a2f'; rrect(ctx, -5, -3.5, 13, 7, 2); ctx.fill();
        ctx.fillStyle = big ? '#ff7a3d' : '#222'; ctx.beginPath(); ctx.arc(8, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      } else if (id === 'poison') {
        ctx.rotate(Math.PI);   // 뒤쪽을 향한 분사구 + 독 탱크
        ctx.fillStyle = '#3a1a52'; ctx.beginPath(); ctx.arc(-2, 0, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9be04a'; ctx.beginPath(); ctx.arc(-2, 0, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = big ? '#e0a0ff' : '#b45cff'; ctx.fillRect(1, -1.5, 8, 3);
      } else if (id === 'flamer') {
        ctx.fillStyle = '#5a2a14'; rrect(ctx, -6, -3.5, 10, 7, 2); ctx.fill();
        ctx.fillStyle = big ? '#ffd24a' : '#ff5a1f'; ctx.fillRect(3, -2, 7, 4);
        if (c.sprayOn && c.sprayOn.flamer) { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(11, 0, 3, 0, Math.PI * 2); ctx.fill(); }
      } else if (id === 'ice') {
        ctx.fillStyle = '#2a4a5f'; ctx.fillRect(-5, -3, 10, 6);
        ctx.fillStyle = big ? '#ffffff' : '#9ee8ff'; ctx.fillRect(3, -1.5, 11, 3);
        ctx.fillStyle = '#e8f8ff'; ctx.fillRect(12, -2.5, 3, 5);
      } else if (id === 'harpoon') {
        ctx.fillStyle = '#2a3b4f'; ctx.fillRect(-6, -2.5, 14, 5);
        ctx.fillStyle = big ? '#d0f0ff' : '#8fd8ff'; ctx.fillRect(4, -1, 12, 2);
      }
      ctx.restore();
    }
  }
}
