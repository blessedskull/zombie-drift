'use strict';
// =====================================================================
//  엔진: 카메라
// =====================================================================
function updateCamera(dt) {
  const sp = Math.hypot(car.vx, car.vy);
  // 세로 화면은 좌우가 좁으므로 기본 줌을 조금 멀리. 터치 버튼 영역만큼 차를 화면 위쪽에 둠
  const touchOffset = isTouch ? 110 / cam.zoom : 0;
  cam.x = lerp(cam.x, car.x + car.vx * 0.3, Math.min(1, dt * 4));
  cam.y = lerp(cam.y, car.y + car.vy * 0.3 + touchOffset, Math.min(1, dt * 4));
  cam.zoom = lerp(cam.zoom, CAM_ZOOM - Math.min(sp / 1100, 0.3), Math.min(1, dt * 2));
}

