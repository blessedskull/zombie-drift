'use strict';
// =====================================================================
//  엔진: 충돌 (맵 경계 + 사각 장애물)
// =====================================================================
function insideObstacle(x, y, m) {
  if (x < m || y < m || x > WORLD - m || y > WORLD - m) return true;
  for (const b of buildings) {
    if (x > b.x - m && x < b.x + b.w + m && y > b.y - m && y < b.y + b.h + m) return true;
  }
  return false;
}

// 원 vs (맵 경계 + 사각 장애물). 밀어낼 벡터와 법선 반환
function resolveCircle(x, y, r) {
  let px = 0, py = 0, nx = 0, ny = 0, hit = false;
  if (x - r < 0) { px += r - x; nx += 1; hit = true; }
  if (x + r > WORLD) { px -= x + r - WORLD; nx -= 1; hit = true; }
  if (y - r < 0) { py += r - y; ny += 1; hit = true; }
  if (y + r > WORLD) { py -= y + r - WORLD; ny -= 1; hit = true; }
  for (const b of buildings) {
    if (x + r < b.x || x - r > b.x + b.w || y + r < b.y || y - r > b.y + b.h) continue;
    const qx = clamp(x, b.x, b.x + b.w), qy = clamp(y, b.y, b.y + b.h);
    let dx = x - qx, dy = y - qy;
    const d2 = dx * dx + dy * dy;
    if (d2 >= r * r) continue;
    let o;
    if (d2 < 1e-6) {
      const l = x - b.x, rr = b.x + b.w - x, t = y - b.y, bt = b.y + b.h - y;
      const m = Math.min(l, rr, t, bt);
      if (m === l) { dx = -1; dy = 0; o = l + r; }
      else if (m === rr) { dx = 1; dy = 0; o = rr + r; }
      else if (m === t) { dx = 0; dy = -1; o = t + r; }
      else { dx = 0; dy = 1; o = bt + r; }
    } else {
      const d = Math.sqrt(d2); dx /= d; dy /= d; o = r - d;
    }
    px += dx * o; py += dy * o; nx += dx; ny += dy; hit = true;
  }
  if (!hit) return null;
  const nl = Math.hypot(nx, ny) || 1;
  return { px, py, nx: nx / nl, ny: ny / nl };
}

