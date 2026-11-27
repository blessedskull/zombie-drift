'use strict';
// =====================================================================
//  객체: 죽은 나무 (장식)
// =====================================================================
function drawTree(t) {
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  for (const [x1, y1, x2, y2, w] of t.segs) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1 + 14, y1 + 16); ctx.lineTo(x2 + 14, y2 + 16); ctx.stroke(); }
  ctx.strokeStyle = '#1e1813';
  for (const [x1, y1, x2, y2, w] of t.segs) { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
  ctx.fillStyle = '#2a211a';
  ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2e24';
  ctx.beginPath(); ctx.arc(-2, -2, 8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

