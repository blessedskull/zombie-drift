'use strict';
// =====================================================================
//  게임 업데이트 (매 프레임 로직)
// =====================================================================
function update(rawDt) {
  if (state === 'title') { car.a += rawDt * 0.3; return; }
  if (state !== 'play') return;

  const dt = rawDt;

  if (!car.dead) stats.time += dt;
  updateCar(dt);
  updateSpawns(dt);
  updateZombies(dt);
  updateWeapons(dt);
  updateAirstrikes(dt);
  updateCorpses(dt);
  updateProjectiles(dt);
  updatePickups(dt);
  updateXpOrbs(dt);
  updateFx(dt);
  fadeGore(dt);
  updateCamera(dt);
  zombies = zombies.filter((z) => !z.dead);

  if (stats.comboT > 0) {
    stats.comboT -= dt;
    if (stats.comboT <= 0) endCombo();
  }
  if (stats.levelFx > 0) stats.levelFx -= rawDt * 1.5;
  if (stats.banner) { stats.banner.t -= rawDt; if (stats.banner.t <= 0) stats.banner = null; }

  // 목표 달성 → 끊김 없이 다음 페이즈 (초과 처치 수는 이월)
  if (!car.dead && stats.phaseKills >= stats.quota) {
    stats.phaseKills -= stats.quota;
    startPhase(stats.phase + 1);
  }

  if (car.dead) {
    car.deadT += rawDt;
    if (car.deadT > 1.8) {
      state = 'over'; overAt = performance.now();
      sfx.over();
      if (stats.phase > best) { best = stats.phase; localStorage.setItem('zd_best_phase', best); stats.newBest = true; }
    }
  }
}

function endCombo() {
  const bonus = comboBonus(stats.combo);
  if (bonus > 0) {
    gainXp(bonus);
    floatText(car.x, car.y - 50, `${stats.combo} 콤보 보너스 +${bonus} EXP`, '#ffb347', 22);
    sfx.combo(stats.combo);
  }
  stats.combo = 0; stats.comboT = 0;
}

