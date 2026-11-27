'use strict';
// =====================================================================
//  UI: HUD (플레이 중 화면)
// =====================================================================
// 플레이 중 HUD 버튼 (일시정지 / 소리)
function hudButtons() {
  const mm = Math.min(150, VW * 0.3);
  const y = 16 + mm + 12;
  return [
    { id: 'pause', x: VW - 16 - 40, y, w: 40, h: 34 },
    { id: 'mute',  x: VW - 16 - 88, y, w: 40, h: 34 },
  ];
}

function hudText(txt, x, y, size, color = '#fff', align = 'left', weight = 800, base = 'top') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = base;
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = color; ctx.fillText(txt, x, y);
}

function bar(x, y, w, h, frac, color, label) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  hudText(label, x + 6, y + 2, h - 4, '#fff', 'left', 700);
}

function drawHUD() {
  const c = car;
  // 좌상단: 페이즈 / 처치 진행 / 콤보  (내구도·경험치는 차 아래에 표시)
  const lw = 230;
  hudText(`PHASE ${stats.phase}`, 16, 12, 26, '#ffd34d');
  bar(16, 46, lw, 16, stats.phaseKills / stats.quota, '#d9534f', `처치 ${Math.min(stats.phaseKills, stats.quota)} / ${stats.quota}`);

  if (stats.combo > 1) {
    const bonus = comboBonus(stats.combo);
    hudText(`${stats.combo} COMBO`, 16, 74, 24, stats.combo >= COMBO_MIN ? '#ffb347' : '#fff');
    ctx.fillStyle = '#ffb347'; ctx.fillRect(18, 104, 130 * (stats.comboT / COMBO_WINDOW), 4);
    hudText(bonus > 0 ? `보너스 +${bonus} EXP 예정` : `${COMBO_MIN}콤보부터 보너스`, 18, 112, 12, '#e8d7b8', 'left', 600);
  }

  // 장착 무기 목록
  let wy = 134;
  for (const id of WEAPON_IDS) {
    const lv = car.weapons[id];
    if (!lv) continue;
    const w = WEAPONS[id], n = weaponMounts(id, lv), pw = weaponPower(id, lv);
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rrect(ctx, 16, wy, 22, 20, 4); ctx.fill();
    hudText(w.icon, 27, wy + 10, 13, w.color, 'center', 900, 'middle');
    hudText(`${w.name} x${n}${pw > 1 ? '  파워 ' + pw.toFixed(1) : ''}`, 44, wy + 8, 13, w.color, 'left', 700, 'middle');
    // 남은 장착 시간
    const left = car.wLeft[id] || 0, f = clamp(left / WEAPON_DURATION, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(44, wy + 16, 110, 4);
    ctx.fillStyle = left < 5 && Math.floor(left * 4) % 2 === 0 ? '#ff5b4d' : w.color;
    ctx.fillRect(44, wy + 16, 110 * f, 4);
    hudText(`${Math.ceil(left)}s`, 160, wy + 18, 11, '#cfd3da', 'left', 600, 'middle');
    wy += 28;
  }

  // 우상단: 미니맵 / 버튼 / 속도
  drawMinimap();
  for (const b of hudButtons()) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rrect(ctx, b.x, b.y, b.w, b.h, 6); ctx.fill();
    if (b.id === 'pause') {
      ctx.fillStyle = '#fff'; ctx.fillRect(b.x + 13, b.y + 9, 5, 16); ctx.fillRect(b.x + 22, b.y + 9, 5, 16);
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(b.x + 9, b.y + 13); ctx.lineTo(b.x + 15, b.y + 13); ctx.lineTo(b.x + 22, b.y + 7);
      ctx.lineTo(b.x + 22, b.y + 27); ctx.lineTo(b.x + 15, b.y + 21); ctx.lineTo(b.x + 9, b.y + 21); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = sfx.muted ? '#ff5b4d' : '#fff'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      if (sfx.muted) { ctx.moveTo(b.x + 25, b.y + 12); ctx.lineTo(b.x + 33, b.y + 22); ctx.moveTo(b.x + 33, b.y + 12); ctx.lineTo(b.x + 25, b.y + 22); }
      else { ctx.arc(b.x + 23, b.y + 17, 7, -0.9, 0.9); }
      ctx.stroke();
    }
  }
  const hb = hudButtons()[0];
  const kmh = Math.round(Math.hypot(c.vx, c.vy) * 0.3);
  hudText(`${kmh}`, VW - 62, hb.y + hb.h + 10, 30, '#fff', 'right');
  hudText('km/h', VW - 16, hb.y + hb.h + 22, 13, '#cfd3da', 'right', 600);
  if (c.spinK > 0.05) {
    const k = c.spinK;
    hudText(k >= 1 ? 'MAX SPIN!' : 'SPIN', VW - 16, hb.y + hb.h + 46, 15 + k * 6, k >= 1 ? '#ff7fd8' : '#b78cff', 'right', 900);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(VW - 96, hb.y + hb.h + 72, 80, 5);
    ctx.fillStyle = '#b78cff'; ctx.fillRect(VW - 96, hb.y + hb.h + 72, 80 * k, 5);
  } else if (c.drifting) hudText('DRIFT', VW - 16, hb.y + hb.h + 46, 15, '#7fd8ff', 'right', 800);

  if (isTouch) drawTouchButtons();

  if (stats.banner) {
    ctx.globalAlpha = clamp(stats.banner.t, 0, 1);
    hudText(stats.banner.txt, VW / 2, VH * 0.3, 38, stats.banner.color, 'center', 900);
    if (stats.banner.sub) hudText(stats.banner.sub, VW / 2, VH * 0.3 + 48, 16, '#fff', 'center', 700);
    ctx.globalAlpha = 1;
  }

  const danger = c.hurtT > 0 ? 0.35 : c.hp < S.maxHp * 0.3 && !c.dead ? 0.15 + Math.sin(performance.now() / 150) * 0.08 : 0;
  if (danger > 0) {
    const rg = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.35, VW / 2, VH / 2, Math.max(VW, VH) * 0.7);
    rg.addColorStop(0, 'rgba(255,0,0,0)'); rg.addColorStop(1, `rgba(255,0,0,${danger})`);
    ctx.fillStyle = rg; ctx.fillRect(0, 0, VW, VH);
  }
}

// 차 아래에 따라다니는 내구도 / 경험치 게이지 (화면 좌표, 회전·줌과 무관하게 고정 크기)
function drawCarGauges(sx, sy) {
  const c = car;
  if (c.dead) return;
  const w = 64, x = Math.round(sx - w / 2), y = Math.round(sy + 32 * (car.scale || 1));
  const hpF = clamp(c.hp / S.maxHp, 0, 1);
  const need = xpNeed(stats.level);
  const glow = Math.max(0, stats.levelFx || 0);

  // 배경
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rrect(ctx, x - 3, y - 3, w + 6, 17, 3); ctx.fill();
  // 내구도
  ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x, y, w, 6);
  ctx.fillStyle = c.hurtT > 0 ? '#ffffff' : hpF < 0.3 ? '#ff4d4d' : hpF < 0.6 ? '#ffc94d' : '#4cd964';
  ctx.fillRect(x, y, w * hpF, 6);
  // 경험치 (레벨업 순간 반짝임)
  ctx.fillStyle = '#1d2a33'; ctx.fillRect(x, y + 8, w, 3);
  ctx.fillStyle = glow > 0 ? `rgb(${79 + 176 * glow | 0},${195 + 60 * glow | 0},255)` : '#4fc3ff';
  ctx.fillRect(x, y + 8, w * clamp(stats.xp / need, 0, 1), 3);
  // 레벨 표시
  hudText(`Lv.${stats.level}`, x - 6, y + 5, 12, glow > 0 ? '#ffffff' : '#9fdcff', 'right', 800, 'middle');
}

function drawTouchButtons() {
  for (const b of touchButtons()) {
    const on = touchKeys[b.code];
    ctx.fillStyle = on ? 'rgba(232,163,61,0.55)' : 'rgba(255,255,255,0.12)';
    rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    ctx.strokeStyle = on ? '#e8a33d' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    rrect(ctx, b.x, b.y, b.w, b.h, 14); ctx.stroke();
    const big = b.label.length <= 1;
    hudText(b.label, b.x + b.w / 2, b.y + b.h / 2, big ? 34 : 15, '#fff', 'center', 800, 'middle');
  }
}

function drawMinimap() {
  const mm = Math.min(150, VW * 0.3), mx = VW - mm - 16, my = 16, s = mm / WORLD;
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(mx - 4, my - 4, mm + 8, mm + 8);
  ctx.fillStyle = '#2b2620'; ctx.fillRect(mx, my, mm, mm);
  ctx.fillStyle = '#4a4540';
  for (const t of trees) ctx.fillRect(mx + t.x * s - 2, my + t.y * s - 2, 4, 4);
  for (const z of zombies) {
    ctx.fillStyle = z.chase ? '#ff4040' : '#8a3030';
    const sz = z.type === 'tank' || z.type === 'bloater' ? 3 : 2;
    ctx.fillRect(mx + z.x * s - 1, my + z.y * s - 1, sz, sz);
  }
  // 정예 좀비
  for (const z of zombies) {
    if (!ZT[z.type].elite) continue;
    ctx.fillStyle = Math.floor(performance.now() / 250) % 2 ? '#ff3d5a' : '#ffd34d';
    ctx.fillRect(mx + z.x * s - 3.5, my + z.y * s - 3.5, 7, 7);
  }
  // 운반 좀비 / 아이템은 크게 강조
  for (const z of zombies) {
    if (!z.carry) continue;
    ctx.fillStyle = CARRIER[z.carry].color;
    ctx.fillRect(mx + z.x * s - 2, my + z.y * s - 2, 4, 4);
  }
  for (const p of pickups) {
    ctx.fillStyle = p.kind === 'airstrike' ? '#ff3a5a' : p.kind === 'weapon' ? '#ff9a3c' : '#7dff8a';
    ctx.fillRect(mx + p.x * s - 2, my + p.y * s - 2, 5, 5);
  }
  ctx.fillStyle = '#ffcc33';
  ctx.beginPath(); ctx.arc(mx + car.x * s, my + car.y * s, 3.5, 0, Math.PI * 2); ctx.fill();
  const hw = VW / 2 / cam.zoom, hh = VH / 2 / cam.zoom;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  ctx.strokeRect(mx + (cam.x - hw) * s, my + (cam.y - hh) * s, hw * 2 * s, hh * 2 * s);
}

