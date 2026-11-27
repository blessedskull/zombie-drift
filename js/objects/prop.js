'use strict';
// =====================================================================
//  객체: 묘비 (부서지는 소품)
// =====================================================================
function breakProp(p, vx, vy) {
  p.broken = true;
  shake = Math.min(18, shake + 1.5);
  sfx.stone();
  const sp = Math.hypot(vx, vy) || 1;
  for (let i = 0; i < 14; i++) {
    particles.push({ x: p.x, y: p.y, vx: vx * 0.5 + rand(-120, 120), vy: vy * 0.5 + rand(-120, 120), life: rand(0.3, 0.7), max: 0.7, size: rand(2, 5), color: `rgb(${p.shade},${p.shade},${p.shade + 8})` });
  }
  // 바닥에 잔해
  for (let i = 0; i < 6; i++) {
    const t = rand(5, 40);
    g.fillStyle = `rgba(${p.shade},${p.shade},${p.shade + 8},0.8)`;
    g.save(); g.translate(p.x + (vx / sp) * t + rand(-8, 8), p.y + (vy / sp) * t + rand(-8, 8)); g.rotate(rand(Math.PI));
    g.fillRect(-rand(2, 5), -rand(2, 4), rand(4, 9), rand(3, 7));
    g.restore();
  }
}

function drawProp(p) {
  const s = p.shade;
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  if (p.kind === 'cross') {
    ctx.fillRect(-2, -10, 7, 26); ctx.fillRect(-7, -4, 17, 6);
    ctx.fillStyle = `rgb(${s},${s - 8},${s - 18})`;
    ctx.fillRect(-4, -14, 7, 26); ctx.fillRect(-10, -8, 19, 6);
  } else if (p.kind === 'obelisk') {
    ctx.fillRect(-7, -7, 18, 18);
    ctx.fillStyle = `rgb(${s},${s},${s + 10})`; ctx.fillRect(-10, -10, 20, 20);
    ctx.fillStyle = `rgb(${s + 25},${s + 25},${s + 35})`;
    ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(0, 0); ctx.lineTo(10, -10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgb(${s - 25},${s - 25},${s - 15})`;
    ctx.beginPath(); ctx.moveTo(10, -10); ctx.lineTo(0, 0); ctx.lineTo(10, 10); ctx.closePath(); ctx.fill();
  } else {
    rrect(ctx, -8, -4, 20, 12, 3); ctx.fill();
    ctx.fillStyle = `rgb(${s},${s},${s + 8})`;
    ctx.beginPath(); ctx.moveTo(-11, 4); ctx.lineTo(-11, -4); ctx.arc(0, -4, 11, Math.PI, 0); ctx.lineTo(11, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(0,0,0,0.25)`;
    ctx.fillRect(-6, -5, 12, 2); ctx.fillRect(-5, -1, 10, 2);
  }
  ctx.restore();
}

