'use strict';
// =====================================================================
//  렌더 (월드 → 오버레이 → UI)
// =====================================================================
function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.fillStyle = '#0d0e10';
  ctx.fillRect(0, 0, VW, VH);

  const z = cam.zoom;
  const shx = 0, shy = 0;   // 화면 흔들림 효과 사용 안 함
  const hw = VW / 2 / z, hh = VH / 2 / z;

  ctx.save();
  ctx.translate(VW / 2 + shx, VH / 2 + shy);
  ctx.scale(z, z);
  ctx.translate(-cam.x, -cam.y);

  const x0 = Math.max(0, Math.floor(cam.x - hw - 20)), y0 = Math.max(0, Math.floor(cam.y - hh - 20));
  const x1 = Math.min(WORLD, Math.ceil(cam.x + hw + 20)), y1 = Math.min(WORLD, Math.ceil(cam.y + hh + 20));
  if (x1 > x0 && y1 > y0) {
    ctx.drawImage(ground, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    ctx.drawImage(gore, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);   // 서서히 사라지는 흔적
    // 바닥(+흔적)만 어둡게 → 이후 그리는 좀비/차/아이템이 도드라짐
    ctx.fillStyle = `rgba(6,8,12,${GROUND_DIM})`;
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  }

  // 맵 경계: 묘지 철제 울타리
  ctx.strokeStyle = '#2e2f33'; ctx.lineWidth = 4;
  ctx.strokeRect(-4, -4, WORLD + 8, WORLD + 8);
  ctx.strokeRect(-12, -12, WORLD + 24, WORLD + 24);
  ctx.fillStyle = '#45474d';
  for (let k = 0; k <= WORLD; k += 36) {
    ctx.fillRect(k - 3, -15, 6, 14); ctx.fillRect(k - 3, WORLD + 1, 6, 14);
    ctx.fillRect(-15, k - 3, 14, 6); ctx.fillRect(WORLD + 1, k - 3, 14, 6);
  }

  const vis = (x, y, m) => x > cam.x - hw - m && x < cam.x + hw + m && y > cam.y - hh - m && y < cam.y + hh + m;

  for (const p of props) if (!p.broken && vis(p.x, p.y, 30)) drawProp(p);
  for (const p of puddles) if (vis(p.x, p.y, p.r + 10)) drawPuddle(p);
  for (const p of pickups) if (vis(p.x, p.y, 60)) drawPickup(p);
  for (const o of xpOrbs) if (vis(o.x, o.y, 30)) drawXpOrb(o);
  for (const c of corpses) if (vis(c.x, c.y, 40)) drawCorpse(c);
  for (const zb of zombies) if (vis(zb.x, zb.y, 40)) drawZombie(zb);
  drawCar(car);
  for (const p of projectiles) if (vis(p.x, p.y, 20)) drawProjectile(p);
  for (const s of shots) drawShot(s);
  for (const s of strikes) drawAirstrike(s);

  for (const s of smokes) if (vis(s.x, s.y, 140)) drawSmoke(s);
  drawParticles(vis);   // 일반 + 발광 파티클 + 폭발/총구 화염

  for (const t of trees) if (vis(t.x, t.y, 160)) drawTree(t);

  for (const t of texts) drawFloatText(t);
  ctx.globalAlpha = 1;
  ctx.restore();

  const vg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.75);
  vg.addColorStop(0, 'rgba(10,20,16,0)'); vg.addColorStop(1, 'rgba(6,14,12,0.5)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(70,100,90,0.04)'; ctx.fillRect(0, 0, VW, VH);   // 묘지 안개 톤 (약하게)

  if (state === 'play' || state === 'pause') {
    // 차의 화면 좌표 (흔들림 제외 → 게이지가 떨리지 않음)
    drawCarGauges(VW / 2 + (car.x - cam.x) * z, VH / 2 + (car.y - cam.y) * z);
    drawHUD();
  }
  if (state === 'title') drawTitle();
  if (state === 'pause') drawOverlay('일시정지', ['P / Esc 로 계속']);
  if (state === 'over') drawGameOver();
}

