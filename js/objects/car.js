'use strict';
// =====================================================================
//  객체: 플레이어 차량
// =====================================================================
function updateCar(dt) {
  const c = car, ctl = !c.dead;
  const up = ctl && inp('KeyW', 'ArrowUp');
  const down = ctl && inp('KeyS', 'ArrowDown');
  const left = ctl && inp('KeyA', 'ArrowLeft');
  const right = ctl && inp('KeyD', 'ArrowRight');
  const hb = ctl && inp('Space', 'ShiftLeft', 'ShiftRight');   // 드리프트 키

  let fx = Math.cos(c.a), fy = Math.sin(c.a);
  let rx = -fy, ry = fx;
  let vf = c.vx * fx + c.vy * fy;   // 전진 방향 속도
  let vl = c.vx * rx + c.vy * ry;   // 측면 미끄러짐 속도

  if (up) vf += S.accel * Math.max(0, 1 - vf / S.top) * dt;   // 타이어=가속, 엔진=최고속
  if (vf > S.top) vf -= (vf - S.top) * 2 * dt;
  if (down) vf -= (vf > 30 ? CAR.brake : CAR.reverse) * dt;
  const spinPrev = clamp((c.driftHold - SPIN.delay) / SPIN.build, 0, 1);
  if (!up && !down) { const rf = CAR.rolling * (1 - (1 - SPIN.rolling) * spinPrev) * dt; vf = Math.abs(vf) < rf ? 0 : vf - Math.sign(vf) * rf; }
  if (vf < -CAR.maxReverse) vf = -CAR.maxReverse;

  // 스핀 게이지: 드리프트 키를 누르고 있는 시간에 비례
  if (hb) c.driftHold += dt; else c.driftHold = Math.max(0, c.driftHold - dt * 3);
  const spinK = clamp((c.driftHold - SPIN.delay) / SPIN.build, 0, 1);
  c.spinK = spinK;

  const grip = hb ? CAR.handbrakeGrip * (1 - (1 - SPIN.grip) * spinK) : CAR.grip;
  vl *= Math.exp(-grip * dt);
  if (hb) vf *= Math.exp(-0.35 * dt);
  c.braking = (down && vf > 30) || hb;

  let sIn = (right ? 1 : 0) - (left ? 1 : 0);
  // 모바일 조이스틱: 미는 방향으로 차머리를 돌림 (약 30° 이상 차이나면 최대 조향)
  const jv = ctl && joyVec();
  if (jv) {
    let diff = Math.atan2(jv.y, jv.x) - c.a;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (Math.abs(diff) > 2.8 && c.joySide) diff = c.joySide * Math.abs(diff);   // 정반대일 때 좌우 떨림 방지
    c.joySide = Math.sign(diff) || 1;
    sIn = clamp(diff / 0.5, -1, 1);
  }
  c.steer = lerp(c.steer, sIn, Math.min(1, dt * 10));
  let turn = c.steer * CAR.turnRate * clamp(vf / 160, -1, 1) / (1 + Math.abs(vf) / 1400);
  if (hb) turn *= CAR.handbrakeTurn;

  // 스핀: 방향은 조향 입력 → 현재 회전 방향 → 오른쪽 순으로 결정
  if (spinK > 0) {
    if (sIn !== 0) c.spinDir = sIn;
    else if (!c.spinDir) c.spinDir = Math.sign(c.av) || 1;
    const moving = Math.min(1, (Math.hypot(c.vx, c.vy) + (up ? 200 : 0)) / SPIN.minSpeed);
    turn = lerp(turn, c.spinDir * SPIN.maxRate * moving, spinK);
  } else if (!hb) c.spinDir = 0;
  c.av = turn;   // 각속도 (좀비 타격 판정용)

  c.vx = fx * vf + rx * vl;
  c.vy = fy * vf + ry * vl;
  c.a += turn * dt;
  c.x += c.vx * dt;
  c.y += c.vy * dt;

  // 장애물 충돌: 차체를 원 3개로 근사
  let impact = 0, impX = 0, impY = 0;
  const cs = c.scale || 1;
  for (const off0 of [-15, 0, 15]) {
    const off = off0 * cs;
    const res = resolveCircle(c.x + fx * off, c.y + fy * off, 13 * cs);
    if (!res) continue;
    c.x += res.px; c.y += res.py;
    const vn = c.vx * res.nx + c.vy * res.ny;
    if (vn < 0) {
      c.vx -= 1.35 * vn * res.nx; c.vy -= 1.35 * vn * res.ny;
      if (-vn > impact) { impact = -vn; impX = c.x + fx * off - res.nx * 13 * cs; impY = c.y + fy * off - res.ny * 13 * cs; }
    }
  }
  if (impact > 60) {
    for (let i = 0; i < Math.min(20, impact / 25); i++) {
      particles.push({ x: impX, y: impY, vx: rand(-200, 200), vy: rand(-200, 200), life: rand(0.2, 0.5), max: 0.5, size: rand(1.5, 3), color: '#ffd27a' });
    }
  }
  if (impact > CAR.crashThreshold && !c.dead) {
    const dmg = (impact - CAR.crashThreshold) * CAR.crashDamage * S.dmgMul;
    damageCar(dmg);
    shake = Math.min(18, shake + impact * 0.02);
    floatText(c.x, c.y - 30, `-${Math.round(dmg)}`, '#ff6b5b', 16);
    sfx.crash(impact);
  } else if (impact > 120) sfx.crash(impact);

  // 묘비: 막지 않고 지나가면 부서짐
  if (Math.abs(vf) > 20) {
    for (const p of props) {
      if (p.broken) continue;
      const dx = p.x - c.x, dy = p.y - c.y;
      if (dx * dx + dy * dy > 1600) continue;
      const lx = dx * fx + dy * fy, ly = -dx * fy + dy * fx;
      if (Math.abs(lx) < c.len / 2 + p.r && Math.abs(ly) < c.wid / 2 + p.r) breakProp(p, c.vx, c.vy);
    }
  }

  // 드리프트 & 스키드 자국
  fx = Math.cos(c.a); fy = Math.sin(c.a); rx = -fy; ry = fx;
  const sp = Math.hypot(c.vx, c.vy);
  vl = c.vx * rx + c.vy * ry;
  c.drifting = (Math.abs(vl) > 120 && sp > 170 || spinK > 0.25) && !c.dead;
  const skid = c.drifting || (c.braking && sp > 220);
  const bx = c.x - fx * c.len * 0.32, by = c.y - fy * c.len * 0.32;
  const wheels = [[bx + rx * c.wid * 0.42, by + ry * c.wid * 0.42], [bx - rx * c.wid * 0.42, by - ry * c.wid * 0.42]];
  if (skid) {
    if (c.skidPrev) {
      g.strokeStyle = 'rgba(18,12,6,0.35)'; g.lineWidth = 5; g.lineCap = 'round';
      g.beginPath();
      for (let i = 0; i < 2; i++) { g.moveTo(c.skidPrev[i][0], c.skidPrev[i][1]); g.lineTo(wheels[i][0], wheels[i][1]); }
      g.stroke();
    }
    c.skidPrev = wheels;
    if (Math.random() < 0.6) {
      const w = wheels[Math.random() < 0.5 ? 0 : 1];
      smokes.push({ x: w[0], y: w[1], vx: c.vx * 0.1 + rand(-20, 20), vy: c.vy * 0.1 + rand(-20, 20), r: rand(6, 10), life: 0.9, max: 0.9 });
    }
  } else c.skidPrev = null;

  if (c.hurtT > 0) c.hurtT -= dt;
  if (c.bumpT > 0) c.bumpT -= dt;
  if (c.dead && Math.random() < 0.5) {
    smokes.push({ x: c.x + rand(-10, 10), y: c.y + rand(-10, 10), vx: rand(-15, 15), vy: rand(-15, 15), r: rand(10, 16), life: 1.6, max: 1.6, dark: true });
  }
}

// flash=false: 좀비 들이받기처럼 잦은 피해는 화면 붉은 번쩍임 없이 차체만 살짝 깜빡임
function damageCar(d, flash = true) {
  const c = car;
  if (c.dead) return;
  c.hp -= d;
  if (flash) c.hurtT = 0.12; else c.bumpT = 0.06;
  if (c.hp <= 0) {
    c.hp = 0; c.dead = true; shake = 25;
    sfx.carExplode();
    spawnExplosion(c.x, c.y, 160);
    spawnExplosion(c.x + rand(-30, 30), c.y + rand(-30, 30), 90);
    banner('차량 파괴!', '#ff5b4d');
  }
}

function drawCar(c) {
  const fx = Math.cos(c.a), fy = Math.sin(c.a);
  const k = c.scale || 1;
  if (!c.dead) {
    // 전조등 빛
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const hx = c.x + fx * c.len / 2, hy = c.y + fy * c.len / 2;
    const grad = ctx.createRadialGradient(hx, hy, 10, hx, hy, 300);
    grad.addColorStop(0, 'rgba(255,240,190,0.2)'); grad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(hx - fy * 10, hy + fx * 10);
    ctx.lineTo(hx + fx * 300 - fy * 100, hy + fy * 300 + fx * 100);
    ctx.lineTo(hx + fx * 300 + fy * 100, hy + fy * 300 - fx * 100);
    ctx.lineTo(hx + fy * 10, hy - fx * 10);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(c.x, c.y);
  // 부드러운 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(5 * k, 7 * k, c.len * 0.62, c.wid * 0.85, c.a, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(c.a);
  ctx.scale(k, k);   // 레벨이 오를수록 차체가 커짐
  const L = CAR_BASE.len, W = CAR_BASE.wid;
  const u = upgrades || { engine: 0, trans: 0, bumper: 0, tire: 0 };
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rrect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 6); ctx.fill();

  // ---- 타이어: 타이어 레벨에 따라 두껍고 길어지며 밖으로 튀어나옴 (몬스터 트럭) ----
  const tl = Math.min(15, u.tire);
  const tireW = 6 + tl * 0.55, tireL = 12 + tl * 0.35, tireOut = tl * 0.25;
  const hub = tl >= 10 ? '#e8d070' : tl >= 5 ? '#c8ccd4' : '#555';
  const tire = (x, y, rot) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    ctx.fillStyle = '#0d0d0d'; rrect(ctx, -tireL / 2, -tireW / 2, tireL, tireW, 2.5); ctx.fill();
    ctx.strokeStyle = '#303030'; ctx.lineWidth = 1 + tl * 0.05;
    for (let q = -tireL / 2 + 2; q <= tireL / 2 - 1; q += 2.6) { ctx.beginPath(); ctx.moveTo(q, -tireW / 2); ctx.lineTo(q, tireW / 2); ctx.stroke(); }
    if (tl >= 3) { ctx.fillStyle = hub; ctx.beginPath(); ctx.arc(0, 0, Math.min(tireW, tireL) * 0.22, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  };
  const ty = W / 2 + tireOut;
  tire(-L / 2 + 10, -ty, 0); tire(-L / 2 + 10, ty, 0);
  tire(L / 2 - 11, -ty, c.steer * 0.5); tire(L / 2 - 11, ty, c.steer * 0.5);
  if (tl >= 6 && !c.dead) {   // 펜더 (타이어 덮개)
    ctx.fillStyle = 'rgba(20,20,22,0.9)';
    for (const x of [-L / 2 + 10, L / 2 - 11]) for (const s of [-1, 1]) { rrect(ctx, x - tireL / 2 - 1, s > 0 ? W / 2 - 2 : -W / 2 - 2 - tireOut + 2, tireL + 2, tireOut + 2, 2); ctx.fill(); }
  }

  // ---- 차체 (레벨별 도색) ----
  const paint = carPaintFor(stats.level);
  const spr = carSprite(c.dead ? 'dead' : 'normal', paint);
  ctx.drawImage(spr.cv, -spr.w / 2, -spr.h / 2, spr.w, spr.h);
  if (!c.dead && (c.hurtT > 0 || c.bumpT > 0)) {
    ctx.globalAlpha = c.hurtT > 0 ? 0.85 : 0.35;
    const wspr = carSprite('white');
    ctx.drawImage(wspr.cv, -wspr.w / 2, -wspr.h / 2, wspr.w, wspr.h);
    ctx.globalAlpha = 1;
  }
  if (!c.dead) {
    // ---- 미션: 옆면 장갑판 / 루프 케이지 ----
    const tr = Math.min(15, u.trans);
    if (tr >= 4) {
      const ag = ctx.createLinearGradient(0, -W / 2 - 2, 0, -W / 2 + 2);
      ag.addColorStop(0, '#9aa0aa'); ag.addColorStop(1, '#4a4e56');
      ctx.fillStyle = ag;
      for (const s of [-1, 1]) { rrect(ctx, -L / 2 + 13, s < 0 ? -W / 2 - 1.5 : W / 2 - 1.5, 18, 3, 1); ctx.fill(); }
      ctx.fillStyle = '#2a2a2e';
      for (const s of [-1, 1]) for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(-L / 2 + 15 + q * 4.6, s * W / 2, 0.8, 0, Math.PI * 2); ctx.fill(); }
    }
    if (tr >= 8) {
      ctx.strokeStyle = '#1a1a1c'; ctx.lineWidth = 1.6;
      ctx.strokeRect(-L / 2 + 10, -W / 2 + 4, 18, W - 8);
      ctx.beginPath(); ctx.moveTo(-L / 2 + 10, -W / 2 + 4); ctx.lineTo(-L / 2 + 28, W / 2 - 4); ctx.moveTo(-L / 2 + 10, W / 2 - 4); ctx.lineTo(-L / 2 + 28, -W / 2 + 4); ctx.stroke();
    }
    // ---- 엔진: 보닛 흡기구 / 배기관 ----
    const en = Math.min(15, u.engine);
    if (en >= 5) {
      ctx.fillStyle = '#1a1a1c'; rrect(ctx, L / 2 - 13, -3.5, 8, 7, 1.5); ctx.fill();
      ctx.fillStyle = '#c8ccd4'; ctx.fillRect(L / 2 - 6, -2.5, 1.2, 5);
    }
    if (en >= 10) {
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#8a8f99'; rrect(ctx, -L / 2 - 4, s * (W / 2 - 4) - 1.5, 6, 3, 1); ctx.fill();
        if (keys.ArrowUp || keys.KeyW || touchKeys.ArrowUp) {   // 가속 시 배기 화염
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(255,${140 + Math.random() * 80 | 0},40,0.85)`;
          ctx.beginPath(); ctx.moveTo(-L / 2 - 4, s * (W / 2 - 4) - 1.5); ctx.lineTo(-L / 2 - 10 - Math.random() * 6, s * (W / 2 - 4)); ctx.lineTo(-L / 2 - 4, s * (W / 2 - 4) + 1.5); ctx.fill();
          ctx.restore();
        }
      }
    }
    // 브레이크등 / 헤드라이트 발광
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    if (c.braking) {
      ctx.fillStyle = 'rgba(255,40,30,0.9)';
      ctx.fillRect(-L / 2, -W / 2 + 2, 2.5, 5); ctx.fillRect(-L / 2, W / 2 - 7, 2.5, 5);
      ctx.fillStyle = 'rgba(255,30,20,0.25)';
      ctx.beginPath(); ctx.arc(-L / 2 - 2, -W / 2 + 4.5, 7, 0, Math.PI * 2); ctx.arc(-L / 2 - 2, W / 2 - 4.5, 7, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,248,200,0.35)';
    ctx.beginPath(); ctx.arc(L / 2, -W / 2 + 4.5, 5, 0, Math.PI * 2); ctx.arc(L / 2, W / 2 - 4.5, 5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // ---- 범퍼: 레벨에 따라 두꺼워지고 넓어짐 → 5레벨 스파이크 → 10레벨 V자 쟁기 ----
    const bl = Math.min(15, u.bumper);
    const bd = 3 + bl * 0.9, bw = W + bl * 1.3;
    const bg = ctx.createLinearGradient(L / 2, 0, L / 2 + bd, 0);
    bg.addColorStop(0, bl > 0 ? '#d4d8e0' : '#666'); bg.addColorStop(1, bl > 0 ? '#5a5e68' : '#333');
    ctx.fillStyle = bg;
    if (bl >= 10) {
      // V자 쟁기 (제설기 형태)
      const tip = bd + 6;
      ctx.beginPath(); ctx.moveTo(L / 2 - 1, -bw / 2); ctx.lineTo(L / 2 + bd * 0.6, -bw / 2 - 2); ctx.lineTo(L / 2 + tip, 0);
      ctx.lineTo(L / 2 + bd * 0.6, bw / 2 + 2); ctx.lineTo(L / 2 - 1, bw / 2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#050505'; ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(L / 2 + 1, -bw / 2 + 2); ctx.lineTo(L / 2 + tip - 2, 0); ctx.lineTo(L / 2 + 1, bw / 2 - 2); ctx.stroke();
    } else {
      rrect(ctx, L / 2, -bw / 2, bd, bw, 1.5); ctx.fill();
      ctx.strokeStyle = '#050505'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (bl >= 5) {   // 스파이크
      const n = bl >= 10 ? 7 : 5, front = bl >= 10 ? L / 2 + bd * 0.6 : L / 2 + bd;
      ctx.fillStyle = '#e8e8ee';
      for (let q = 0; q < n; q++) {
        const sy = -bw / 2 + 3 + q * ((bw - 6) / (n - 1));
        const fxp = bl >= 10 ? front + (1 - Math.abs(sy) / (bw / 2)) * 6 : front;
        ctx.beginPath(); ctx.moveTo(fxp - 1, sy - 2); ctx.lineTo(fxp + 4 + bl * 0.2, sy); ctx.lineTo(fxp - 1, sy + 2); ctx.closePath(); ctx.fill();
      }
    }
    if (c.weapons) drawWeaponMounts(c);
  }
  ctx.restore();
}

