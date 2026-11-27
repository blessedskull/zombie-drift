'use strict';
// =====================================================================
//  엔진: 입력 (키보드 / 마우스 / 터치)
// =====================================================================
const keys = {};
const mouse = { x: -1, y: -1 };
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (!e.repeat) onKey(e.code);
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; for (const k in touchKeys) touchKeys[k] = false; if (state === 'play') state = 'pause'; });

// 화면 좌표 → 게임 논리 좌표
function toGame(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return [(cx - r.left) / SCALE, (cy - r.top) / SCALE];
}
canvas.addEventListener('mousemove', (e) => { [mouse.x, mouse.y] = toGame(e.clientX, e.clientY); });
canvas.addEventListener('mousedown', (e) => { const [x, y] = toGame(e.clientX, e.clientY); onClick(x, y); });

// ---------- 터치 조작 (터치 기기에서만 표시) ----------
const touchKeys = {};
let isTouch = false;
// 모바일 조작: 오른쪽 = 4방향 패드 (위 가속 / 아래 브레이크 / 좌우 핸들, 대각선은 두 방향 동시)
//              왼쪽   = 드리프트 버튼 (길게 누르면 스핀)
const TOUCH_CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
let padThumb = null;   // 패드 위 엄지 위치 (그리기용)
function touchLayout() {
  const r = 88;
  return {
    pad: { cx: VW - 16 - r, cy: VH - 30 - r, r },
    drift: { x: 16, y: VH - 30 - 160, w: 118, h: 160 },
  };
}
function updateTouches(e) {
  e.preventDefault();
  isTouch = true;
  for (const c of TOUCH_CODES) touchKeys[c] = false;
  padThumb = null;
  if (state !== 'play') return;
  const { pad, drift } = touchLayout();
  for (const t of e.touches) {
    const [x, y] = toGame(t.clientX, t.clientY);
    if (x >= drift.x - 10 && x <= drift.x + drift.w + 10 && y >= drift.y - 10 && y <= drift.y + drift.h + 10) { touchKeys.Space = true; continue; }
    const dx = x - pad.cx, dy = y - pad.cy, d = Math.hypot(dx, dy);
    if (d > pad.r * 1.4) continue;            // 패드 바깥 (여유 있게 판정)
    padThumb = { x, y };
    if (d < pad.r * 0.18) continue;           // 가운데 데드존
    // 8방향: 축 성분이 충분하면 그 방향 ON → 대각선이면 두 방향 동시
    const k = 0.38;
    if (dy < -d * k) touchKeys.ArrowUp = true;
    if (dy > d * k) touchKeys.ArrowDown = true;
    if (dx < -d * k) touchKeys.ArrowLeft = true;
    if (dx > d * k) touchKeys.ArrowRight = true;
  }
}
canvas.addEventListener('touchstart', (e) => {
  updateTouches(e);
  for (const t of e.changedTouches) { const [x, y] = toGame(t.clientX, t.clientY); onClick(x, y, true); }
}, { passive: false });
canvas.addEventListener('touchmove', updateTouches, { passive: false });
canvas.addEventListener('touchend', updateTouches, { passive: false });
canvas.addEventListener('touchcancel', updateTouches, { passive: false });
const inp = (...codes) => codes.some((c) => keys[c] || touchKeys[c]);

