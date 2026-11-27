'use strict';
// =====================================================================
//  객체: 날아가는 시체
// =====================================================================
function updateCorpses(dt) {
  for (const c of corpses) {
    c.x += c.vx * dt; c.y += c.vy * dt;
    c.rot += c.spin * dt;
    const f = Math.exp(-2.6 * dt);
    c.vx *= f; c.vy *= f; c.spin *= f;
    const sp = Math.hypot(c.vx, c.vy);
    const res = resolveCircle(c.x, c.y, c.r * 0.8);
    if (res) {
      c.x += res.px; c.y += res.py;
      const vn = c.vx * res.nx + c.vy * res.ny;
      if (vn < 0) { c.vx -= 1.5 * vn * res.nx; c.vy -= 1.5 * vn * res.ny; if (-vn > 150) bloodDecal(c.x, c.y, -res.nx, -res.ny, false); }
    }
    // 핏자국 궤적
    c.bleedT -= dt;
    if (c.bleedT <= 0 && sp > 60) {
      c.bleedT = 0.04;
      gc.fillStyle = `rgba(100,8,8,${rand(0.3, 0.5)})`;
      gc.beginPath(); gc.arc(c.x + rand(-4, 4), c.y + rand(-4, 4), rand(2, 5), 0, Math.PI * 2); gc.fill();
    }
    // 볼링: 빠르게 날아가는 시체가 다른 좀비를 쓰러뜨림
    if (sp > 330) {   // 시체 볼링 (연쇄 처치 과다 방지로 기준 상향)
      for (const z of zombies) {
        if (z.dead) continue;
        const dx = z.x - c.x, dy = z.y - c.y, rr = z.r + c.r;
        if (dx * dx + dy * dy < rr * rr) {
          if (z.hp > 1) { z.hp -= 1; knockZombie(z, c.vx * 0.6, c.vy * 0.6); c.vx *= -0.3; c.vy *= -0.3; break; }
          killZombie(z, c.vx * 0.75 + rand(-80, 80), c.vy * 0.75 + rand(-80, 80), false, true);
          c.vx *= 0.7; c.vy *= 0.7;
        }
      }
    }
    if (sp < 15) { stampCorpse(c); c.done = true; }
  }
  corpses = corpses.filter((c) => !c.done);
}

function stampCorpse(c) {
  const def = ZT[c.type];
  gc.save();
  gc.translate(c.x, c.y); gc.rotate(c.rot);
  const pool = gc.createRadialGradient(0, 0, c.r * 0.3, 0, 0, c.r * 1.9);
  pool.addColorStop(0, 'rgba(70,4,4,0.75)'); pool.addColorStop(0.7, 'rgba(90,8,8,0.45)'); pool.addColorStop(1, 'rgba(90,8,8,0)');
  gc.fillStyle = pool;
  gc.beginPath(); gc.ellipse(0, 0, c.r * 1.9, c.r * 1.5, 0, 0, Math.PI * 2); gc.fill();
  drawCorpseBody(gc, c);
  gc.fillStyle = 'rgba(0,0,0,0.35)';
  if (c.half) { gc.beginPath(); gc.rect(-c.r * 2, c.half > 0 ? 0 : -c.r * 2, c.r * 4, c.r * 2); gc.clip(); }
  gc.beginPath(); gc.arc(0, 0, c.r, 0, Math.PI * 2); gc.fill();
  gc.restore();
}

// 시체 몸통 (half 가 있으면 절단된 반쪽만 + 붉은 단면)
function drawCorpseBody(c2d, c) {
  if (!c.half) { drawZombieBody(c2d, c.type, c.carry, c.variant, c.r, 0, false); return; }
  c2d.save();
  c2d.beginPath(); c2d.rect(-c.r * 2, c.half > 0 ? 0 : -c.r * 2, c.r * 4, c.r * 2); c2d.clip();
  drawZombieBody(c2d, c.type, c.carry, c.variant, c.r, 0, false);
  // 단면: 살 / 뼈 / 피
  c2d.fillStyle = '#6a0a0a'; c2d.fillRect(-c.r * 1.1, -2.5, c.r * 2.2, 5);
  c2d.fillStyle = '#b83a3a'; c2d.fillRect(-c.r * 0.8, -1.5, c.r * 1.6, 3);
  c2d.fillStyle = '#efe4cc'; c2d.beginPath(); c2d.arc(-c.r * 0.1, 0, 1.8, 0, Math.PI * 2); c2d.arc(c.r * 0.35, 0, 1.4, 0, Math.PI * 2); c2d.fill();
  c2d.restore();
}

function drawCorpse(c) {
  ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
  drawCorpseBody(ctx, c);
  ctx.restore();
}
