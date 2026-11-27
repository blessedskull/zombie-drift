'use strict';
// =====================================================================
//  객체: 공중 폭격 (폭격 아이템을 먹은 자리에 경고 → 전투기 통과 → 폭탄 연속 투하)
// =====================================================================
let strikes = [];

function callAirstrike(x, y) {
  const A = AIRSTRIKE;
  const ang = rand(Math.PI * 2);   // 전투기 진입 방향
  const bombs = [];
  for (let i = 0; i < A.bombs; i++) {
    // 진입 방향을 따라 줄지어 떨어지되 좌우로 흩어짐 (융단 폭격)
    const along = (i / (A.bombs - 1) - 0.5) * A.radius * 1.8 + rand(-30, 30);
    const side = rand(-A.radius, A.radius) * 0.6;
    bombs.push({
      x: clamp(x + Math.cos(ang) * along - Math.sin(ang) * side, 20, WORLD - 20),
      y: clamp(y + Math.sin(ang) * along + Math.cos(ang) * side, 20, WORLD - 20),
      t: A.warn + i * A.interval,   // 착탄 시각
      done: false,
    });
  }
  strikes.push({ x, y, ang, t: 0, bombs, end: A.warn + A.bombs * A.interval + 0.6 });
  banner('공중 폭격 요청!', '#ff5a6e', '폭격 지점에서 벗어나지 않아도 차는 안전합니다');
  sfx.siren();
}

function updateAirstrikes(dt) {
  const A = AIRSTRIKE;
  for (const s of strikes) {
    const prev = s.t;
    s.t += dt;
    if (prev < A.warn - 0.4 && s.t >= A.warn - 0.4) sfx.jet();
    for (const b of s.bombs) {
      if (b.done || s.t < b.t) continue;
      b.done = true;
      explodeAt(b.x, b.y, A.blast, A.dmg + stats.phase * A.dmgPerPhase);
    }
  }
  strikes = strikes.filter((s) => s.t < s.end);
}

// ---------- 렌더 ----------
function drawAirstrike(s) {
  const A = AIRSTRIKE;
  const now = performance.now();
  // 폭격 지점 표적 (경고)
  if (s.t < A.warn + s.bombs.length * A.interval) {
    const pulse = 0.5 + Math.sin(now / 90) * 0.5;
    ctx.save();
    ctx.strokeStyle = `rgba(255,60,80,${0.45 + pulse * 0.45})`; ctx.lineWidth = 4;
    ctx.setLineDash([18, 12]); ctx.lineDashOffset = -now / 30;
    ctx.beginPath(); ctx.arc(s.x, s.y, A.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(s.x - 26, s.y); ctx.lineTo(s.x + 26, s.y); ctx.moveTo(s.x, s.y - 26); ctx.lineTo(s.x, s.y + 26);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `rgba(255,40,60,${0.06 + pulse * 0.06})`;
    ctx.beginPath(); ctx.arc(s.x, s.y, A.radius, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // 떨어지는 폭탄: 착탄 0.6초 전부터 그림자가 커지고 폭탄이 내려옴
  for (const b of s.bombs) {
    if (b.done) continue;
    const left = b.t - s.t;
    if (left > 0.6) continue;
    const k = 1 - left / 0.6;
    ctx.fillStyle = `rgba(0,0,0,${0.2 + k * 0.4})`;
    ctx.beginPath(); ctx.ellipse(b.x, b.y, 6 + k * 10, 3 + k * 5, 0, 0, Math.PI * 2); ctx.fill();
    const h = (1 - k) * 160;
    ctx.save(); ctx.translate(b.x, b.y - h);
    ctx.fillStyle = '#2a2d30'; ctx.beginPath(); ctx.ellipse(0, 0, 5, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a5f66'; ctx.fillRect(-6, -12, 12, 3);
    ctx.restore();
  }
  // 전투기 그림자: 진입 방향으로 폭격 지점을 가로질러 통과
  const fly = (s.t - (A.warn - 0.5)) / 1.6;
  if (fly > 0 && fly < 1) {
    const d = (fly - 0.5) * 2400;
    const px = s.x + Math.cos(s.ang) * d, py = s.y + Math.sin(s.ang) * d;
    ctx.save(); ctx.translate(px, py); ctx.rotate(s.ang);
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();   // 기체 실루엣 (위에서 본 모양)
    ctx.moveTo(60, 0); ctx.lineTo(10, -8); ctx.lineTo(-5, -55); ctx.lineTo(-20, -55); ctx.lineTo(-15, -8);
    ctx.lineTo(-45, -6); ctx.lineTo(-55, -22); ctx.lineTo(-62, -22); ctx.lineTo(-58, 0);
    ctx.lineTo(-62, 22); ctx.lineTo(-55, 22); ctx.lineTo(-45, 6); ctx.lineTo(-15, 8); ctx.lineTo(-20, 55);
    ctx.lineTo(-5, 55); ctx.lineTo(10, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
