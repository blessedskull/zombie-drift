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
// 모바일 조작: 왼쪽 = 드리프트 버튼,  오른쪽 = 조그셔틀(조이스틱) 방향키
const TOUCH_CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
function touchButtons() {
  const by = VH - 30;
  return [
    { code: 'Space', label: '드리프트', x: 16, y: by - 150, w: 140, h: 150, sub: '길게: 스핀' },
  ];
}
// 조이스틱: 기본 위치는 오른쪽 아래, 오른쪽 하단 영역 어디를 눌러도 그 자리에서 시작
const joy = { id: null, cx: 0, cy: 0, kx: 0, ky: 0, r: 64 };
function joyHome() { return [VW - 16 - 90, VH - 30 - 90]; }
function joyZone(x, y) { return x > VW * 0.5 && y > VH * 0.35; }
function updateTouches(e) {
  e.preventDefault();
  isTouch = true;
  for (const c of TOUCH_CODES) touchKeys[c] = false;
  if (state !== 'play') { joy.id = null; return; }
  if (e.type === 'touchstart' && joy.id === null) {
    for (const t of e.changedTouches) {
      const [x, y] = toGame(t.clientX, t.clientY);
      if (joyZone(x, y)) { joy.id = t.identifier; joy.cx = x; joy.cy = y; break; }
    }
  }
  let joyAlive = false;
  for (const t of e.touches) {
    const [x, y] = toGame(t.clientX, t.clientY);
    if (t.identifier === joy.id) {
      joyAlive = true;
      let dx = x - joy.cx, dy = y - joy.cy;
      const d = Math.hypot(dx, dy);
      if (d > joy.r) { dx *= joy.r / d; dy *= joy.r / d; }
      joy.kx = dx; joy.ky = dy;
      // 미는 방향 = 차가 향할 방향, 데드존 밖이면 가속 (조향은 car.js 에서 joyVec 로 처리)
      if (Math.hypot(dx, dy) / joy.r > 0.3) touchKeys.ArrowUp = true;
      continue;
    }
    for (const b of touchButtons()) {
      if (x >= b.x - 10 && x <= b.x + b.w + 10 && y >= b.y - 10 && y <= b.y + b.h + 10) touchKeys[b.code] = true;
    }
  }
  if (!joyAlive) { joy.id = null; joy.kx = joy.ky = 0; }
}
// 조이스틱 방향 (데드존 안이거나 안 누르면 null)
function joyVec() {
  if (joy.id === null) return null;
  const m = Math.hypot(joy.kx, joy.ky) / joy.r;
  return m > 0.3 ? { x: joy.kx, y: joy.ky, m } : null;
}
canvas.addEventListener('touchstart', (e) => {
  updateTouches(e);
  for (const t of e.changedTouches) { const [x, y] = toGame(t.clientX, t.clientY); onClick(x, y, true); }
}, { passive: false });
canvas.addEventListener('touchmove', updateTouches, { passive: false });
canvas.addEventListener('touchend', updateTouches, { passive: false });
canvas.addEventListener('touchcancel', updateTouches, { passive: false });
const inp = (...codes) => codes.some((c) => keys[c] || touchKeys[c]);

