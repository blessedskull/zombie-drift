'use strict';
// =====================================================================
//  객체: 스피터 산성 침
// =====================================================================
function updateProjectiles(dt) {
  for (const p of projectiles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (Math.random() < 0.5) particles.push({ x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(-20, 20), life: 0.3, max: 0.3, size: 3, color: '#a5e04a' });
    if (insideObstacle(p.x, p.y, 0)) p.life = 0;
    if (!car.dead && Math.hypot(p.x - car.x, p.y - car.y) < 24) {
      p.life = 0;
      const dmg = 10 * S.dmgMul * PHASE.dmgMul(stats.phase);
      damageCar(dmg);
      floatText(car.x, car.y - 30, `-${Math.round(dmg)}`, '#a5e04a', 16);
      sfx.acid();
      for (let i = 0; i < 12; i++) particles.push({ x: p.x, y: p.y, vx: rand(-150, 150), vy: rand(-150, 150), life: 0.4, max: 0.4, size: rand(2, 4), color: '#a5e04a' });
    }
    if (p.life <= 0) {
      gc.fillStyle = 'rgba(140,200,50,0.25)';
      gc.beginPath(); gc.arc(p.x, p.y, rand(10, 16), 0, Math.PI * 2); gc.fill();
    }
  }
  projectiles = projectiles.filter((p) => p.life > 0);
}

function drawProjectile(p) {
  ctx.fillStyle = '#a5e04a'; ctx.beginPath(); ctx.arc(p.x, p.y, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e4ff9a'; ctx.beginPath(); ctx.arc(p.x - 1.5, p.y - 1.5, 2.5, 0, Math.PI * 2); ctx.fill();
}
