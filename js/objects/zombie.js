'use strict';
// =====================================================================
//  객체: 좀비 (스폰 / AI / 처치 / 렌더)
// =====================================================================
// ---------- 좀비 무리 스폰 ----------
function spawnHorde() {
  const p = stats.phase;
  const [mn, mx] = PHASE.hordeSize(p);
  const size = randInt(mn, mx);
  const weights = PHASE.typeWeights(p);
  for (let tries = 0; tries < 40; tries++) {
    const cx = rand(80, WORLD - 80), cy = rand(80, WORLD - 80);
    if (Math.hypot(cx - car.x, cy - car.y) < 750) continue;  // 차 근처엔 안 생김
    if (insideObstacle(cx, cy, 30)) continue;
    let placed = 0;
    for (let i = 0; i < size * 3 && placed < size && zombies.length < MAX_ZOMBIES; i++) {
      const a = rand(Math.PI * 2), d = rand(0, 40 + size * 6);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      if (insideObstacle(x, y, 20)) continue;
      zombies.push(makeZombie(x, y, pickWeighted(weights)));
      placed++;
    }
    return placed > 0;
  }
  return false;
}

// 아이템 운반 좀비 여부 (수리키트 / 무기)
function rollCarrier() {
  const r = Math.random();
  if (r < CARRIER.repair.chance) return 'repair';
  if (r < CARRIER.repair.chance + CARRIER.weapon.chance) return 'weapon';
  if (r < CARRIER.repair.chance + CARRIER.weapon.chance + CARRIER.airstrike.chance) return 'airstrike';
  return null;
}

function makeZombie(x, y, type) {
  const def = ZT[type];
  const a = rand(Math.PI * 2);
  const hp = zombieMaxHp(type, stats.phase);
  return {
    x, y, vx: 0, vy: 0, kx: 0, ky: 0, type, hp, maxHp: hp, r: def.r, stun: 0, spin: 0,
    poisonT: 0, poisonDps: 0, poisonAcc: 0, sawCd: 0, carry: rollCarrier(), variant: randInt(0, 2), burnT: 0, burnAcc: 0, freezeT: 0,
    speed: def.speed * PHASE.speedMul(stats.phase) * rand(0.85, 1.15), phase: rand(10), hitCd: 0, flash: 0, dead: false,
    chase: false, wx: Math.cos(a), wy: Math.sin(a), wT: rand(1, 4), shootT: rand(1, 2.5),
  };
}

function updateSpawns(dt) {
  if (car.dead) return;
  stats.hordeT -= dt;
  if (stats.hordeT <= 0) {
    stats.hordeT = PHASE.respawnEvery;
    if (zombies.length < PHASE.population(stats.phase)) spawnHorde();
  }
}

// 죽지 않고 맞은 좀비: 날아가며 잠시 기절 (기절 중엔 공격/이동 불가)
function knockZombie(z, kvx, kvy) {
  const m = ZT[z.type].heavy || 1;
  z.kx = kvx * m; z.ky = kvy * m;
  z.vx = 0; z.vy = 0;
  z.stun = KNOCK.stun;
  z.spin = rand(-12, 12);
  z.flash = 0.1;
  z.chase = true;
}

function alertNearby(src) {
  for (const z of zombies) {
    if (z.chase || z.dead) continue;
    const dx = z.x - src.x, dy = z.y - src.y;
    if (dx * dx + dy * dy < ALERT_RADIUS * ALERT_RADIUS) z.chase = true;
  }
}

function updateZombies(dt) {
  const c = car;
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  const sp = Math.hypot(c.vx, c.vy);

  for (const z of zombies) {
    if (z.dead) continue;
    const def = ZT[z.type];
    const dx = c.x - z.x, dy = c.y - z.y, d = Math.hypot(dx, dy) || 1;

    // 감지 범위: 들어오면 추격, 멀어지면 포기
    if (!c.dead) {
      if (!z.chase && d < def.aggro) { z.chase = true; alertNearby(z); sfx.groan(); }
      else if (z.chase && d > DEAGGRO_DIST && !def.elite) z.chase = false;
    } else z.chase = false;

    let tx, ty;
    // 중독: 지속 피해 (독극물 웅덩이)
    if (z.poisonT > 0) {
      z.poisonT -= dt; z.poisonAcc += dt;
      if (Math.random() < 0.25) particles.push({ x: z.x + rand(-z.r, z.r) * 0.6, y: z.y + rand(-z.r, z.r) * 0.6, vx: rand(-15, 15), vy: rand(-40, -10), life: 0.5, max: 0.5, size: rand(2, 4), color: Math.random() < 0.5 ? '#b45cff' : '#9be04a' });
      if (z.poisonAcc >= 0.5) {
        z.poisonAcc = 0;
        if (hurtZombie(z, z.poisonDps * 0.5, 0, 0)) continue;
      }
    }
    // 화상: 지속 피해
    if (z.burnT > 0) {
      z.burnT -= dt; z.burnAcc += dt;
      if (Math.random() < 0.3) particles.push({ x: z.x + rand(-z.r, z.r) * 0.6, y: z.y + rand(-z.r, z.r) * 0.6, vx: rand(-20, 20), vy: rand(-60, -20), life: 0.35, max: 0.35, size: rand(2, 4), color: Math.random() < 0.5 ? '#ff8a2a' : '#ffd24a' });
      if (z.burnAcc >= 0.5) { z.burnAcc = 0; if (hurtZombie(z, WEAPONS.flamer.burnDps * 0.5, 0, 0)) continue; }
    }
    if (z.freezeT > 0) {
      // 얼어붙음: 이동/공격 불가
      z.freezeT -= dt;
      z.vx = 0; z.vy = 0; tx = 0; ty = 0;
    } else if (z.stun > 0) {
      z.stun -= dt;
      tx = 0; ty = 0;
    } else if (z.chase) {
      if (z.type === 'spitter') {
        // 적당한 거리를 유지하며 산성 침 발사
        const dir = d < 220 ? -1 : d > 320 ? 1 : 0;
        tx = (dx / d) * z.speed * dir + (-dy / d) * z.speed * 0.5;
        ty = (dy / d) * z.speed * dir + (dx / d) * z.speed * 0.5;
        z.shootT -= dt;
        if (z.shootT <= 0 && d < 480) {
          z.shootT = rand(2.2, 3.2);
          const lead = d / 330;
          const ax = c.x + c.vx * lead * 0.6 - z.x, ay = c.y + c.vy * lead * 0.6 - z.y, al = Math.hypot(ax, ay) || 1;
          projectiles.push({ x: z.x, y: z.y, vx: (ax / al) * 330, vy: (ay / al) * 330, life: 2 });
          sfx.spit();
        }
      } else {
        tx = (dx / d) * z.speed; ty = (dy / d) * z.speed;
      }
    } else {
      // 배회
      z.wT -= dt;
      if (z.wT <= 0) { const a = rand(Math.PI * 2); z.wx = Math.cos(a); z.wy = Math.sin(a); z.wT = rand(1.5, 4); }
      tx = z.wx * z.speed * 0.25; ty = z.wy * z.speed * 0.25;
    }
    if (z.sawCd > 0) z.sawCd -= dt;
    if (z.freezeT <= 0) z.vx = lerp(z.vx, tx, Math.min(1, dt * 3));
    if (z.freezeT <= 0) z.vy = lerp(z.vy, ty, Math.min(1, dt * 3));
    z.x += (z.vx + z.kx) * dt; z.y += (z.vy + z.ky) * dt;
    z.kx *= Math.exp(-KNOCK.friction * dt); z.ky *= Math.exp(-KNOCK.friction * dt);
    z.phase += dt * (Math.hypot(z.vx, z.vy) / 12 + 0.5);
    if (z.hitCd > 0) z.hitCd -= dt;
    if (z.flash > 0) z.flash -= dt;

    const res = resolveCircle(z.x, z.y, z.r);
    if (res) {
      z.x += res.px; z.y += res.py;
      if (!z.chase) { z.wx = res.nx; z.wy = res.ny; }
      // 넉백 중 벽에 부딪히면 튕김
      const kn = z.kx * res.nx + z.ky * res.ny;
      if (kn < 0) { z.kx -= 1.6 * kn * res.nx; z.ky -= 1.6 * kn * res.ny; }
    }

    if (c.dead) continue;
    // 차량(OBB) vs 좀비(원)
    const ox = z.x - c.x, oy = z.y - c.y;
    const lx = ox * fx + oy * fy, ly = -ox * fy + oy * fx;
    const hx = c.len / 2 + z.r, hy = c.wid / 2 + z.r;
    if (Math.abs(lx) < hx && Math.abs(ly) < hy) {
      z.chase = true;
      // 접촉점 속도 = 차 속도 + 각속도 × 반경 (스핀 중엔 차체 끝이 좀비를 후려침)
      const pvx = c.vx - c.av * oy, pvy = c.vy + c.av * ox;
      const hitSp = Math.hypot(pvx, pvy);
      const sawGuard = !!c.weapons.saw;   // 톱니바퀴 장착 중엔 들이받아도 충돌 피해 없음
      if (z.freezeT > 0 && !def.elite && hitSp > 90) {
        shatterZombie(z, pvx, pvy);
        if (!sawGuard) damageCar(def.ram * 0.3 * S.dmgMul, false);
      } else if (hitSp > def.kill && z.hitCd <= 0) {
        z.hp -= S.hitPower; z.hitCd = 0.3; z.flash = 0.1;
        // 들이받은 차도 충돌 피해 (톱니바퀴 장착 시 면제)
        if (!sawGuard) {
          const ramDmg = def.ram * RAM_SPEED_MUL(hitSp) * S.dmgMul * PHASE.dmgMul(stats.phase);
          damageCar(ramDmg, false);
          if (ramDmg >= 2) floatText(c.x, c.y - 30, `-${Math.round(ramDmg)}`, '#ff6b5b', 15);
        }
        if (z.hp <= 0) {
          // 옆으로 튕겨 나가는 방향 = 차 진행 방향 + 측면
          const side = Math.sign(ly) || 1;
          const kvx = pvx * 0.9 + (-fy * side) * hitSp * 0.45;
          const kvy = pvy * 0.9 + (fx * side) * hitSp * 0.45;
          sfx.ram(Math.min(1, hitSp / 500));   // 차체 충돌음
          killZombie(z, kvx, kvy, hitSp >= EXPLODE_SPEED, true);
          const slow = Math.min(0.6, S.hitSlow * (def.heavy ? 2.5 : 1));
          c.vx *= 1 - slow; c.vy *= 1 - slow;
        } else {
          // 죽지 않으면 튕겨 나감
          const side = Math.sign(ly) || 1;
          knockZombie(z,
            pvx * KNOCK.power + (-fy * side) * hitSp * KNOCK.side,
            pvy * KNOCK.power + (fx * side) * hitSp * KNOCK.side);
          const slow = Math.min(0.7, S.hitSlow * (def.heavy ? 3.5 : 2));
          c.vx *= 1 - slow; c.vy *= 1 - slow;
          shake = Math.min(18, shake + (z.type === 'tank' ? 6 : 3));
          bloodDecal(z.x, z.y, c.vx, c.vy, false);
          floatText(z.x, z.y - 26, `${Math.ceil(z.hp)}/${z.maxHp}`, '#ffaaaa', 14);
          sfx.ram(Math.min(1, hitSp / 500));
          sfx.hit();
        }
      } else if (z.type === 'bloater') {
        // 부머에 느리게 닿으면 자폭 → 차 피해
        killZombie(z, 0, 0, true, false);
      } else {
        if (z.stun <= 0 && z.freezeT <= 0) { damageCar(def.dps * dt * S.dmgMul * PHASE.dmgMul(stats.phase)); sfx.hurt(); }
        const penX = hx - Math.abs(lx), penY = hy - Math.abs(ly);
        if (penX < penY) { const s = Math.sign(lx) * penX; z.x += fx * s; z.y += fy * s; }
        else { const s = Math.sign(ly) * penY; z.x += -fy * s; z.y += fx * s; }
      }
    }
  }

  // 좀비끼리 분리
  const n = zombies.length;
  for (let i = 0; i < n; i++) {
    const a = zombies[i];
    if (a.dead) continue;
    for (let j = i + 1; j < n; j++) {
      const b = zombies[j];
      const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r;
      if (dx > rr || dx < -rr || dy > rr || dy < -rr || b.dead) continue;
      const d2 = dx * dx + dy * dy;
      if (d2 < rr * rr && d2 > 0.01) {
        const d = Math.sqrt(d2), o = (rr - d) * 0.5;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      }
    }
  }
}

// 무기 등으로 피해: 죽으면 처치, 아니면 stun>0 이면 넉백+기절, 아니면 살짝 밀림
// slice: 톱니바퀴 처치 → 몸통이 반으로 잘림
function hurtZombie(z, dmg, kvx, kvy, stun = 0, explode = false, slice = false) {
  if (z.dead) return false;
  z.hp -= dmg; z.flash = 0.08; z.chase = true;
  if (z.hp <= 0) { killZombie(z, kvx, kvy, explode, true, slice); return true; }
  if (stun > 0) knockZombie(z, kvx * stun, kvy * stun);
  else { z.kx += kvx * 0.15; z.ky += kvy * 0.15; }
  return false;
}

// rammed: 차로 들이받아 죽였는지 (부머 폭발 피해 판정용)
function killZombie(z, kvx, kvy, explode, rammed, slice = false) {
  if (z.dead) return;
  const def = ZT[z.type];
  z.dead = true;
  stats.totalKills++;
  stats.phaseKills++;
  stats.combo = stats.comboT > 0 ? stats.combo + 1 : 1;
  stats.comboT = COMBO_WINDOW;
  stats.maxCombo = Math.max(stats.maxCombo, stats.combo);
  dropXp(z.x, z.y, def.xp, kvx, kvy);
  // 정예: 무기 상자 + 수리키트 + 처치 알림
  if (def.elite) {
    pickups.push({ kind: 'weapon', weapon: WEAPON_IDS[randInt(0, WEAPON_IDS.length - 1)], x: z.x - 20, y: z.y, life: 30, bob: rand(10) });
    pickups.push({ kind: 'repair', x: z.x + 20, y: z.y, life: 30, bob: rand(10) });
    banner('정예 좀비 처치!', '#ff8a9a', `+${def.xp} EXP · 무기 상자 · 수리키트`);
    sfx.combo(20);
  }
  // 운반 좀비: 아이템 드롭
  if (z.carry === 'repair') pickups.push({ kind: 'repair', x: z.x, y: z.y, life: 18, bob: rand(10) });
  else if (z.carry === 'airstrike') pickups.push({ kind: 'airstrike', x: z.x, y: z.y, life: 25, bob: rand(10) });
  else if (z.carry === 'weapon') pickups.push({ kind: 'weapon', weapon: WEAPON_IDS[randInt(0, WEAPON_IDS.length - 1)], x: z.x, y: z.y, life: 25, bob: rand(10) });

  if (z.type === 'bloater') { bloaterExplode(z, rammed); return; }

  if (slice) {
    // 반으로 잘림: 두 조각이 절단면 수직 방향으로 벌어지며 날아감
    sfx.splat();
    const cut = Math.atan2(kvy, kvx);              // 절단선 방향 = 날아가는 방향
    const px = -Math.sin(cut), py = Math.cos(cut);  // 절단면 수직
    for (const half of [-1, 1]) {
      corpses.push({ x: z.x + px * half * 3, y: z.y + py * half * 3,
        vx: kvx * 0.7 + px * half * 170, vy: kvy * 0.7 + py * half * 170,
        rot: cut, spin: half * rand(3, 7), r: z.r, type: z.type, carry: z.carry, variant: z.variant, bleedT: 0, half });
    }
    bloodDecal(z.x, z.y, kvx, kvy, true);
    for (let i = 0; i < 22; i++) {
      const s = rand(-1, 1);
      particles.push({ x: z.x, y: z.y, vx: kvx * 0.3 + px * s * 260 + rand(-60, 60), vy: kvy * 0.3 + py * s * 260 + rand(-60, 60), life: rand(0.3, 0.7), max: 0.7, size: rand(2, 5), color: Math.random() < 0.8 ? '#8a1414' : '#c23030' });
    }
  } else if (explode) {
    // 산산조각
    shake = Math.min(18, shake + (z.type === 'tank' ? 10 : 4));
    sfx.splat();
    bloodDecal(z.x, z.y, kvx, kvy, true);
    for (let i = 0; i < 26; i++) {
      particles.push({ x: z.x, y: z.y, vx: kvx * 0.6 + rand(-220, 220), vy: kvy * 0.6 + rand(-220, 220), life: rand(0.3, 0.8), max: 0.8, size: rand(2, 6), color: Math.random() < 0.65 ? '#8a1414' : def.color });
    }
  } else {
    // 날아가는 시체 (다른 좀비와 부딪히면 볼링처럼 쓰러뜨림)
    shake = Math.min(18, shake + (z.type === 'tank' ? 8 : 2.5));
    sfx.hit();
    bloodDecal(z.x, z.y, kvx, kvy, false);
    corpses.push({ x: z.x, y: z.y, vx: kvx, vy: kvy, rot: rand(Math.PI * 2), spin: rand(-14, 14), r: z.r, type: z.type, carry: z.carry, variant: z.variant, bleedT: 0 });
    for (let i = 0; i < 10; i++) {
      particles.push({ x: z.x, y: z.y, vx: kvx * 0.4 + rand(-140, 140), vy: kvy * 0.4 + rand(-140, 140), life: rand(0.3, 0.6), max: 0.6, size: rand(2, 4), color: '#8a1414' });
    }
  }
}

function bloaterExplode(z, rammed) {
  shake = Math.min(25, shake + 14);
  sfx.boom();
  spawnExplosion(z.x, z.y, BLOATER_RADIUS, 'acid');
  for (let i = 0; i < 24; i++) {   // 살점 / 고름
    const a = rand(Math.PI * 2), s = rand(80, 380);
    particles.push({ x: z.x, y: z.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.9), max: 0.9, size: rand(3, 7), color: ['#c9d04a', '#8a1414', '#6b7a2a'][randInt(0, 2)] });
  }
  bloodSplatter(z.x, z.y, BLOATER_RADIUS);   // 사방으로 튄 피 자국

  if (!rammed && Math.hypot(car.x - z.x, car.y - z.y) < BLOATER_RADIUS) {
    const dmg = BLOATER_DMG * S.dmgMul * PHASE.dmgMul(stats.phase);
    damageCar(dmg);
    floatText(car.x, car.y - 30, `-${Math.round(dmg)}`, '#ff6b5b', 18);
  }
  // 주변 좀비 연쇄 처치
  for (const o of zombies) {
    if (o.dead || o === z) continue;
    const dx = o.x - z.x, dy = o.y - z.y, d = Math.hypot(dx, dy) || 1;
    if (d < BLOATER_RADIUS) {
      if (o.hp > BLOATER_HIT) { o.hp -= BLOATER_HIT; knockZombie(o, (dx / d) * 380, (dy / d) * 380); continue; }
      killZombie(o, (dx / d) * 420, (dy / d) * 420, d < BLOATER_RADIUS * 0.4, true);
    }
  }
}

// 좀비 몸 그리기: 팔(동적, 앞으로 뻗은 자세) + 미리 그려둔 몸통/머리 스프라이트
function drawZombieBody(c, type, carry, variant, r, armSwing, flash) {
  const spr = zombieSprite(type, carry, variant || 0, flash);
  const sx = r * 0.75, hx = r * 1.25;
  c.lineCap = 'round';
  for (const s of [-1, 1]) {
    const ex = r * 0.55, ey = s * r * 0.68, hy = s * r * 0.42, sw = s < 0 ? armSwing : -armSwing;
    c.strokeStyle = 'rgba(5,5,5,0.9)'; c.lineWidth = r * 0.34 + 2.4;   // 외곽선
    c.beginPath(); c.moveTo(0, s * sx); c.lineTo(ex, ey); c.lineTo(hx + sw, hy); c.stroke();
    c.strokeStyle = flash ? '#fff' : spr.cloth; c.lineWidth = r * 0.34;   // 소매
    c.beginPath(); c.moveTo(0, s * sx); c.lineTo(ex, ey); c.stroke();
    c.strokeStyle = flash ? '#fff' : spr.skin; c.lineWidth = r * 0.27;    // 팔뚝
    c.beginPath(); c.moveTo(ex, ey); c.lineTo(hx + sw, hy); c.stroke();
    c.fillStyle = flash ? '#fff' : shade(spr.skin, -0.2);                  // 손
    c.beginPath(); c.arc(hx + sw, hy, r * 0.17, 0, Math.PI * 2); c.fill();
  }
  c.drawImage(spr.cv, -spr.size / 2, -spr.size / 2, spr.size, spr.size);
}

function drawZombie(z) {
  const def = ZT[z.type];
  const ang = Math.atan2(z.vy, z.vx);
  const wob = z.stun > 0 ? z.spin * (KNOCK.stun - z.stun) : Math.sin(z.phase) * 0.18;
  ctx.save();
  ctx.translate(z.x, z.y);
  // 바닥 그림자 (부드럽게 두 겹)
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(4, 5, z.r * 1.25, z.r * 1.05, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(3, 4, z.r * 0.95, z.r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
  if (z.type === 'bloater') {
    const pulse = 1 + Math.sin(z.phase * 2) * 0.06;
    ctx.scale(pulse, pulse);
  }
  ctx.rotate(ang + wob);
  drawZombieBody(ctx, z.type, z.carry, z.variant, z.r, Math.sin(z.phase * 1.3) * 3, z.flash > 0);
  if (z.poisonT > 0) {   // 중독: 보라빛 + 맥동
    ctx.fillStyle = `rgba(160,70,230,${0.35 + Math.sin(performance.now() / 120) * 0.12})`;
    ctx.beginPath(); ctx.arc(0, 0, z.r * 1.0, 0, Math.PI * 2); ctx.fill();
  }
  if (z.burnT > 0) {   // 불붙음
    ctx.fillStyle = `rgba(255,110,30,${0.35 + Math.sin(performance.now() / 60) * 0.12})`;
    ctx.beginPath(); ctx.arc(0, 0, z.r * 1.05, 0, Math.PI * 2); ctx.fill();
  }
  if (z.freezeT > 0) { // 얼음
    ctx.fillStyle = 'rgba(170,230,255,0.65)';
    ctx.beginPath(); ctx.arc(0, 0, z.r * 1.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8f8ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, z.r * 1.15, 0, Math.PI * 2); ctx.stroke();
  }
  // 눈: 추격 중이면 붉게 빛남
  const ex = z.r * 0.18 + z.r * 0.4, ey = z.r * 0.17;
  if (z.chase) { ctx.fillStyle = 'rgba(255,60,40,0.35)'; ctx.beginPath(); ctx.arc(ex, -ey, 3.2, 0, Math.PI * 2); ctx.arc(ex, ey, 3.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = z.chase ? '#ff4a3a' : '#c8c060';
  ctx.beginPath(); ctx.arc(ex, -ey, 1.4, 0, Math.PI * 2); ctx.arc(ex, ey, 1.4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (z.carry) drawCarrierMark(z);
  if (def.elite) drawEliteMark(z);
  if (z.hp < z.maxHp) {
    ctx.fillStyle = '#000'; ctx.fillRect(z.x - 16, z.y - z.r - 10, 32, 4);
    ctx.fillStyle = '#e44'; ctx.fillRect(z.x - 16, z.y - z.r - 10, 32 * (z.hp / z.maxHp), 4);
  }
  if (z.stun > 0) {   // 기절 표시
    ctx.fillStyle = '#ffe17a';
    const t = performance.now() / 120;
    for (let i = 0; i < 3; i++) { const a = t + i * 2.1; ctx.fillRect(z.x + Math.cos(a) * 10 - 1.5, z.y - z.r - 4 + Math.sin(a) * 3 - 1.5, 3, 3); }
  }
}


// 운반 좀비 표시: 빛나는 테두리 + 머리 위 아이콘 (수리=십자, 무기=톱니)
function drawCarrierMark(z) {
  const cd = CARRIER[z.carry];
  const pulse = 0.5 + Math.sin(performance.now() / 180 + z.phase) * 0.25;
  ctx.strokeStyle = 'rgba(' + cd.aura + ',' + pulse + ')'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 5, 0, Math.PI * 2); ctx.stroke();
  const ix = z.x, iy = z.y - z.r - 20;
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.beginPath(); ctx.arc(ix, iy, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = cd.color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(ix, iy, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = cd.color;
  if (z.carry === 'repair') { ctx.fillRect(ix - 2.5, iy - 7, 5, 14); ctx.fillRect(ix - 7, iy - 2.5, 14, 5); }
  else if (z.carry === 'airstrike') {   // 표적 조준경
    ctx.strokeStyle = cd.color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ix, iy, 6, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ix - 9, iy); ctx.lineTo(ix + 9, iy); ctx.moveTo(ix, iy - 9); ctx.lineTo(ix, iy + 9); ctx.stroke();
    ctx.beginPath(); ctx.arc(ix, iy, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  else {
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.fillRect(ix + Math.cos(a) * 6.5 - 2, iy + Math.sin(a) * 6.5 - 2, 4, 4); }
    ctx.beginPath(); ctx.arc(ix, iy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(ix, iy, 2, 0, Math.PI * 2); ctx.fill();
  }
}

// 얼어붙은 좀비를 들이받으면 얼음 조각으로 산산조각
function shatterZombie(z, kvx, kvy) {
  sfx.shatter();
  for (let i = 0; i < 18; i++) particles.push({ x: z.x, y: z.y, vx: kvx * 0.4 + rand(-240, 240), vy: kvy * 0.4 + rand(-240, 240), life: rand(0.4, 0.8), max: 0.8, size: rand(2, 6), color: Math.random() < 0.6 ? '#c8f0ff' : '#ffffff' });
  z.freezeT = 0;
  killZombie(z, kvx, kvy, true, true);
}

// ---------- 정예 좀비 (페이즈마다 1마리) ----------
function spawnElite() {
  for (let tries = 0; tries < 60; tries++) {
    const a = rand(Math.PI * 2), d = rand(700, 1000);
    const x = clamp(car.x + Math.cos(a) * d, 100, WORLD - 100), y = clamp(car.y + Math.sin(a) * d, 100, WORLD - 100);
    if (insideObstacle(x, y, 40) || Math.hypot(x - car.x, y - car.y) < 600) continue;
    const z = makeZombie(x, y, 'elite');
    z.carry = null; z.chase = true;
    zombies.push(z);
    return z;
  }
  return null;
}

// 정예 표시: 붉은 오라 + 왕관 + 상시 체력바
function drawEliteMark(z) {
  const t = performance.now() / 200;
  ctx.strokeStyle = `rgba(255,60,90,${0.45 + Math.sin(t) * 0.25})`; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(z.x, z.y, z.r + 7, 0, Math.PI * 2); ctx.stroke();
  const cx = z.x, cy = z.y - z.r - 20;
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy + 6); ctx.lineTo(cx - 11, cy - 3); ctx.lineTo(cx - 5, cy + 1); ctx.lineTo(cx, cy - 7);
  ctx.lineTo(cx + 5, cy + 1); ctx.lineTo(cx + 11, cy - 3); ctx.lineTo(cx + 11, cy + 6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#000'; ctx.fillRect(z.x - 24, z.y - z.r - 10, 48, 5);
  ctx.fillStyle = '#ff3d5a'; ctx.fillRect(z.x - 24, z.y - z.r - 10, 48 * clamp(z.hp / z.maxHp, 0, 1), 5);
}
