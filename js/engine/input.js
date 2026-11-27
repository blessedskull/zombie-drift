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
function touchButtons() {
  const by = VH - 24;
  return [
    { code: 'ArrowLeft',  label: '◀',  x: 16,       y: by - 92,  w: 84, h: 92 },
    { code: 'ArrowRight', label: '▶',  x: 108,      y: by - 92,  w: 84, h: 92 },
    { code: 'ArrowUp',    label: '가속', x: VW - 100, y: by - 130, w: 84, h: 130 },
    { code: 'ArrowDown',  label: '브레이크', x: VW - 196, y: by - 62,  w: 88, h: 62 },
    { code: 'Space',      label: '드리프트', x: VW - 196, y: by - 130, w: 88, h: 60 },
  ];
}
function updateTouches(e) {
  e.preventDefault();
  isTouch = true;
  for (const b of touchButtons()) touchKeys[b.code] = false;
  if (state !== 'play') return;
  for (const t of e.touches) {
    const [x, y] = toGame(t.clientX, t.clientY);
    for (const b of touchButtons()) {
      if (x >= b.x - 6 && x <= b.x + b.w + 6 && y >= b.y - 6 && y <= b.y + b.h + 6) touchKeys[b.code] = true;
    }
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

