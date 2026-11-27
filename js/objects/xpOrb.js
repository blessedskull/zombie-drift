'use strict';
// =====================================================================
//  객체: 경험치 구슬 (좀비 처치 시 드롭 → 차로 먹으면 EXP)
// =====================================================================
let xpOrbs = [];

// 큰 경험치는 여러 개로 나눠서 흩뿌림
function dropXp(x, y, amount, kvx = 0, kvy = 0) {
  const n = amount >= 40 ? 4 : amount >= 20 ? 2 : 1;
  const each = Math.ceil(amount / n);
  for (let i = 0; i < n; i++) {
    const a = rand(Math.PI * 2), s = rand(40, 140);
    xpOrbs.push({
      x, y, v: each,
      vx: kvx * 0.25 + Math.cos(a) * s, vy: kvy * 0.25 + Math.sin(a) * s,
      life: XP_LIFE, bob: rand(10), pull: false,
    });
  }
}

function updateXpOrbs(dt) {
  for (const o of xpOrbs) {
    o.life -= dt; o.bob += dt * 5;
    const dx = car.x - o.x, dy = car.y - o.y, d = Math.hypot(dx, dy) || 1;
    if (!car.dead && d < XP_MAGNET) o.pull = true;
    if (o.pull && !car.dead) {
      // 차 쪽으로 가속하며 빨려옴
      const sp = 500 + Math.hypot(car.vx, car.vy);
      o.vx = lerp(o.vx, (dx / d) * sp, Math.min(1, dt * 8));
      o.vy = lerp(o.vy, (dy / d) * sp, Math.min(1, dt * 8));
    } else {
      o.vx *= Math.exp(-4 * dt); o.vy *= Math.exp(-4 * dt);
    }
    o.x += o.vx * dt; o.y += o.vy * dt;
    if (!car.dead && d < 34) {
      o.life = 0;
      gainXp(o.v);
      sfx.xp();
    }
  }
  xpOrbs = xpOrbs.filter((o) => o.life > 0);
}

function drawXpOrb(o) {
  if (o.life < 3 && Math.floor(o.life * 8) % 2 === 0) return;
  const r = 6.5 + Math.min(5, o.v / 8);
  const y = o.y + Math.sin(o.bob) * 2.5;
  // 발광 후광
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(o.x, y, 0, o.x, y, r * 2.8);
  halo.addColorStop(0, 'rgba(79,195,255,0.55)'); halo.addColorStop(1, 'rgba(79,195,255,0)');
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(o.x, y, r * 2.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // 결정: 면마다 다른 밝기로 입체감
  const t = y - r * 1.35, b = y + r * 1.35;
  ctx.fillStyle = '#9fe0ff'; ctx.beginPath(); ctx.moveTo(o.x, t); ctx.lineTo(o.x - r, y); ctx.lineTo(o.x, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4fc3ff'; ctx.beginPath(); ctx.moveTo(o.x, t); ctx.lineTo(o.x + r, y); ctx.lineTo(o.x, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a8ed0'; ctx.beginPath(); ctx.moveTo(o.x, b); ctx.lineTo(o.x - r, y); ctx.lineTo(o.x, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a6aa8'; ctx.beginPath(); ctx.moveTo(o.x, b); ctx.lineTo(o.x + r, y); ctx.lineTo(o.x, y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(5,20,40,0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(o.x, t); ctx.lineTo(o.x + r, y); ctx.lineTo(o.x, b); ctx.lineTo(o.x - r, y); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(o.x - r * 0.35, t + r * 0.45, 2.5, 2.5);
}
