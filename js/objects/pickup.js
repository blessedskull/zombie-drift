'use strict';
// =====================================================================
//  객체: 아이템 (수리키트 / 무기 상자) - 운반 좀비가 떨어뜨림
// =====================================================================
function updatePickups(dt) {
  for (const p of pickups) {
    p.life -= dt; p.bob += dt * 4;
    if (p.msgT > 0) p.msgT -= dt;
    if (!car.dead && Math.hypot(p.x - car.x, p.y - car.y) < 52) {
      if (p.kind === 'airstrike') {
        p.life = 0;
        callAirstrike(car.x, car.y);   // 지금 있는 자리에 폭격
      } else if (p.kind === 'weapon') {
        if (addWeapon(p.weapon)) p.life = 0;
        else if (!(p.msgT > 0)) { p.msgT = 1.5; floatText(p.x, p.y - 24, '무기 슬롯 가득!', '#ff9a3c', 15); sfx.deny(); }
      } else {
        p.life = 0;
        car.hp = Math.min(S.maxHp, car.hp + REPAIR_AMOUNT);
        floatText(p.x, p.y - 20, `수리 +${REPAIR_AMOUNT}`, '#7dff8a', 18);
        sfx.pickup();
      }
    }
  }
  pickups = pickups.filter((p) => p.life > 0);
}

function drawPickup(p) {
  const y = p.y + Math.sin(p.bob) * 3;
  if (p.life < 3 && Math.floor(p.life * 6) % 2 === 0) return;
  const pulse = 0.5 + Math.sin(p.bob * 1.5) * 0.5;
  const strike = p.kind === 'airstrike';
  const weapon = p.kind === 'weapon' || strike;
  const glowRGB = strike ? '255,58,90' : weapon ? '255,154,60' : '125,255,138';
  ctx.save();
  // 바닥 그림자 + 발광 후광 + 맥동 링
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(p.x + 4, p.y + 8, weapon ? 24 : 20, weapon ? 12 : 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(p.x, y);
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, weapon ? 46 : 40);
  halo.addColorStop(0, `rgba(${glowRGB},${0.35 + pulse * 0.2})`); halo.addColorStop(1, `rgba(${glowRGB},0)`);
  ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(0, 0, weapon ? 46 : 40, 0, Math.PI * 2); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = `rgba(${glowRGB},${0.9 - pulse * 0.6})`; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(0, 0, (weapon ? 28 : 24) + pulse * 8, 0, Math.PI * 2); ctx.stroke();
  if (strike) {
    // 폭격 무전기 상자: 빨간 테두리 + 조준경
    const sg = ctx.createLinearGradient(0, -20, 0, 20);
    sg.addColorStop(0, '#4a4f3a'); sg.addColorStop(1, '#262a1e');
    ctx.fillStyle = sg; rrect(ctx, -20, -20, 40, 40, 5); ctx.fill();
    ctx.strokeStyle = '#ff3a5a'; ctx.lineWidth = 3; rrect(ctx, -20, -20, 40, 40, 5); ctx.stroke();
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(10, -26, 3, 10);   // 안테나
    ctx.strokeStyle = '#ff3a5a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-15, 0); ctx.lineTo(15, 0); ctx.moveTo(0, -15); ctx.lineTo(0, 15); ctx.stroke();
    ctx.fillStyle = '#ff3a5a'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if (weapon) {
    // 무기 상자: 나무 질감 + 금속 모서리 + 무기 아이콘
    const w = WEAPONS[p.weapon];
    const wg = ctx.createLinearGradient(0, -20, 0, 20);
    wg.addColorStop(0, '#8a5a2c'); wg.addColorStop(1, '#4a2e14');
    ctx.fillStyle = wg; rrect(ctx, -20, -20, 40, 40, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1;
    for (let k = -12; k <= 12; k += 8) { ctx.beginPath(); ctx.moveTo(-18, k); ctx.lineTo(18, k); ctx.stroke(); }
    ctx.fillStyle = '#c8ccd4';
    for (const [cx, cy] of [[-20, -20], [12, -20], [-20, 12], [12, 12]]) ctx.fillRect(cx, cy, 8, 8);
    ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 3; rrect(ctx, -20, -20, 40, 40, 5); ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = w.color;
    ctx.font = '900 20px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(w.icon, 0, 1);
  } else {
    // 수리키트: 흰 구급상자 + 초록 십자
    const kg = ctx.createLinearGradient(0, -16, 0, 16);
    kg.addColorStop(0, '#ffffff'); kg.addColorStop(1, '#c8d8cc');
    ctx.fillStyle = kg; rrect(ctx, -16, -14, 32, 28, 5); ctx.fill();
    ctx.fillStyle = '#5a6a60'; rrect(ctx, -6, -18, 12, 5, 2); ctx.fill();   // 손잡이
    ctx.strokeStyle = '#2f9e5a'; ctx.lineWidth = 2.5; rrect(ctx, -16, -14, 32, 28, 5); ctx.stroke();
    ctx.fillStyle = '#22b04a';
    ctx.fillRect(-3.5, -10, 7, 20); ctx.fillRect(-10, -3.5, 20, 7);
  }
  ctx.restore();
}
