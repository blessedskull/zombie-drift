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
// 모바일 조작: 왼쪽 = 브레이크·악셀 페달,  오른쪽 = 핸들 (긴 좌·우회전 영역, 누른 위치로 회전 각도 조절)
//   좌우 끝(드리프트 구간)까지 밀면 최대 조향 + 드리프트 키를 누른 것과 같음
const TOUCH_CODES = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
function touchButtons() {
  const by = VH - 30;
  return [
    // 위 = 악셀, 아래 = 브레이크
    { code: 'ArrowUp',   label: '악셀',     x: 16, y: by - 222, w: 160, h: 120 },
    { code: 'ArrowDown', label: '브레이크', x: 16, y: by - 92,  w: 160, h: 92 },
  ];
}
function steerBar() {
  const by = VH - 30, x = 200, w = VW - 16 - x, h = 175;
  return { x, y: by - h, w, h, cx: x + w / 2 };
}
const STEER_CENTER = 0.15; // 바 반쪽 길이 중 이 비율 안쪽 = 직진 구간 (바깥으로 갈수록 점점 크게 꺾임)
const DRIFT_ZONE = 0.8;    // 바 반쪽 길이 중 이 비율 바깥 = 드리프트 구간
let touchSteer = 0;        // -1(최대 좌회전) ~ 1(최대 우회전)
let touchSteerPos = 0;     // 누른 위치 (-1 ~ 1, 표시용)
function updateTouches(e) {
  e.preventDefault();
  isTouch = true;
  for (const c of TOUCH_CODES) touchKeys[c] = false;
  touchSteer = 0; touchSteerPos = 0;
  if (state !== 'play') return;
  const bar = steerBar();
  for (const t of e.touches) {
    const [x, y] = toGame(t.clientX, t.clientY);
    if (x >= bar.x - 8 && x <= bar.x + bar.w + 16 && y >= bar.y - 30 && y <= bar.y + bar.h + 20) {
      const n = clamp((x - bar.cx) / (bar.w / 2), -1, 1), m = Math.abs(n), sg = Math.sign(n) || 1;
      touchSteerPos = n;
      if (m < STEER_CENTER) continue;   // 가운데 = 직진
      touchSteer = sg * Math.min(1, (m - STEER_CENTER) / (DRIFT_ZONE - STEER_CENTER));
      touchKeys[n < 0 ? 'ArrowLeft' : 'ArrowRight'] = true;
      if (m >= DRIFT_ZONE) touchKeys.Space = true;   // 끝까지 밀면 드리프트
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

