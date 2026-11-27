'use strict';
// =====================================================================
//  UI: 메뉴 화면 (타이틀 / 일시정지 / 게임오버)
// =====================================================================
function drawOverlay(title, lines, titleColor = '#fff') {
  ctx.fillStyle = 'rgba(8,9,12,0.7)'; ctx.fillRect(0, 0, VW, VH);
  hudText(title, VW / 2, VH * 0.28, 50, titleColor, 'center', 900);
  lines.forEach((l, i) => hudText(l, VW / 2, VH * 0.28 + 80 + i * 30, 17, '#d7dbe2', 'center', 600));
}

function drawTitle() {
  ctx.fillStyle = 'rgba(8,9,12,0.65)'; ctx.fillRect(0, 0, VW, VH);
  const y = VH * 0.12;
  hudText('ZOMBIE', VW / 2, y, 68, '#8fd16a', 'center', 900);
  hudText('DRIFT', VW / 2, y + 66, 68, '#e8a33d', 'center', 900);
  const lines = [
    '좀비 무리를 차로 들이받아 처치하세요.',
    '느리게 부딪히면 좀비에게 공격당합니다.',
    '경험치를 모아 레벨업하면 차량 능력치 전부 +1!',
    '초록=수리키트 · 주황=무기 · 빨강=공중 폭격',
    '무기 2개까지 30초 장착 · 같은 무기는 강화',
    '',
    'PC  W A S D / 방향키 · Space/Shift 드리프트',
    '드리프트를 길게 누르면 빙글빙글 스핀!',
    'P 일시정지 · M 소리 켜기/끄기',
    '모바일  왼쪽 가속·브레이크·드리프트 · 오른쪽 핸들',
  ];
  lines.forEach((l, i) => hudText(l, VW / 2, y + 170 + i * 28, 15, i >= 5 ? '#9aa3b2' : '#d7dbe2', 'center', 600));
  if (Math.floor(performance.now() / 500) % 2 === 0) hudText('터치 / Enter 로 시작', VW / 2, y + 452, 24, '#fff', 'center', 800);
  if (best > 0) hudText(`최고 기록  PHASE ${best}`, VW / 2, y + 494, 16, '#ffe17a', 'center', 700);
}

function drawGameOver() {
  const m = Math.floor(stats.time / 60), s = Math.floor(stats.time % 60);
  drawOverlay('GAME OVER', [
    `도달 페이즈  ${stats.phase}${stats.newBest ? '   (신기록!)' : ''}`,
    `최고 기록  PHASE ${best}`,
    `총 처치  ${stats.totalKills}    최대 콤보  ${stats.maxCombo}`,
    `차량 레벨  Lv.${stats.level}    생존  ${m}:${String(s).padStart(2, '0')}`,
    '',
    '터치 / Enter 로 재시작',
  ], '#ff5b4d');
}

