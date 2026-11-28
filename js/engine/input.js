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
// 모바일 조작: 왼쪽 = 가속 / 드리프트 / 후진,  오른쪽 = 긴 좌·우회전 바 (누른 위치로 회전 각도 조절)
const TOUCH_CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
function touchButtons() {
  const by = VH - 30;
  return [
    { code: 'ArrowUp',   label: '가속',     x: 16,  y: by - 170, w: 92, h: 170 },
    { code: 'Space',     label: '드리프트', x: 116, y: by - 170, w: 84, h: 100, sub: '길게: 스핀' },
    { code: 'ArrowDown', label: '후진',     x: 116, y: by - 62,  w: 84, h: 62 },
  ];
}
// 회전 바: 가운데 → 바깥쪽으로 갈수록 크게 꺾임
function steerBar() {
  const by = VH - 30, x = 216, w = VW - 16 - x, h = 120;
  return { x, y: by - h, w, h, cx: x + w / 2 };
}
const STEER_MIN = 0.25;   // 가운데 쪽 끝을 눌렀을 때의 조향량
let touchSteer = 0;       // -1(최대 좌회전) ~ 1(최대 우회전)
function updateTouches(e) {
  e.preventDefault();
  isTouch = true;
  for (const c of TOUCH_CODES) touchKeys[c] = false;
  touchSteer = 0;
  if (state !== 'play') return;
  const bar = steerBar();
  for (const t of e.touches) {
    const [x, y] = toGame(t.clientX, t.clientY);
    if (x >= bar.x - 12 && x <= bar.x + bar.w + 16 && y >= bar.y - 30 && y <= bar.y + bar.h + 20) {
      const n = clamp((x - bar.cx) / (bar.w / 2), -1, 1);
      touchSteer = (Math.sign(n) || 1) * (STEER_MIN + (1 - STEER_MIN) * Math.abs(n));
      touchKeys[n < 0 ? 'ArrowLeft' : 'ArrowRight'] = true;
      continue;
    }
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

