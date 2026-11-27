'use strict';
// =====================================================================
//  ZOMBIE DRIFT - 메인 루프 (마지막에 로드)
// =====================================================================
newGame(false);
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  sfx.update(Math.hypot(car.vx, car.vy), inp('KeyW', 'ArrowUp'), car.drifting, state === 'play' && !car.dead);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

