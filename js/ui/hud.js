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
  // 좌상단: 페이즈 / 처치 진행 / 장착 무기  (내구도·경험치는 차 아래, 콤보는 차 옆에 표시)
  const lw = 230;
  hudText(`PHASE ${stats.phase}`, 16, 12, 26, '#ffd34d');
  bar(16, 46, lw, 16, stats.phaseKills / stats.quota, '#d9534f', `처치 ${Math.min(stats.phaseKills, stats.quota)} / ${stats.quota}`);

  // 장착 무기 목록
  let wy = 74;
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
  drawCarCombo(sx, sy);
}

// 차 오른쪽 옆에 콤보 표시 (처치할 때마다 톡 튀는 효과 + 남은 시간 막대)
function drawCarCombo(sx, sy) {
  if (stats.combo < 2) return;
  const k = car.scale || 1;
  const x = Math.round(Math.min(VW - 96, sx + 36 * k)), y = Math.round(sy - 14 * k);
  const hot = stats.combo >= COMBO_MIN;
  const pop = clamp((stats.comboT - (COMBO_WINDOW - 0.15)) / 0.15, 0, 1);   // 방금 처치했으면 크게
  const size = Math.min(30, 17 + Math.log2(stats.combo) * 2) * (1 + pop * 0.35);
  hudText(`${stats.combo}`, x, y, size, hot ? '#ffb347' : '#ffffff', 'left', 900, 'middle');
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  const nw = ctx.measureText(`${stats.combo}`).width;
  hudText('COMBO', x + nw + 4, y + 2, 11, hot ? '#ffd9a0' : '#cfd3da', 'left', 800, 'middle');
  // 남은 콤보 시간
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x, y + size * 0.5 + 2, 64, 4);
  ctx.fillStyle = hot ? '#ffb347' : '#ffffff';
  ctx.fillRect(x, y + size * 0.5 + 2, 64 * clamp(stats.comboT / COMBO_WINDOW, 0, 1), 4);
  const bonus = comboBonus(stats.combo);
  hudText(bonus > 0 ? `+${bonus} EXP` : `${COMBO_MIN}콤보부터 보너스`, x, y + size * 0.5 + 14, 10, '#e8d7b8', 'left', 700, 'middle');
}

function drawTouchButtons() {
  drawSteerWheel();
  for (const b of touchButtons()) drawPedal(b, touchKeys[b.code]);
}

// 페달: 위가 살짝 좁은 금속판 + 고무 미끄럼방지 홈. 밟으면 눌려 들어감
function drawPedal(b, on) {
  const accent = b.code === 'ArrowUp' ? '76,217,100' : '255,91,77';
  const press = on ? 5 : 0, inset = b.w * 0.12;
  const x = b.x + (on ? 2 : 0), y = b.y + press, w = b.w - (on ? 4 : 0), h = b.h - press;
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(x + inset, y); ctx.lineTo(x + w - inset, y);
    ctx.quadraticCurveTo(x + w - inset * 0.3, y, x + w - inset * 0.3 + 0.01, y + 10);
    ctx.lineTo(x + w, y + h - 12); ctx.quadraticCurveTo(x + w, y + h, x + w - 12, y + h);
    ctx.lineTo(x + 12, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - 12);
    ctx.lineTo(x + inset * 0.3, y + 10); ctx.quadraticCurveTo(x + inset * 0.3, y, x + inset, y);
    ctx.closePath();
  };
  // 그림자
  if (!on) { ctx.save(); ctx.translate(0, 5); shape(); ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill(); ctx.restore(); }
  // 금속판
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, on ? '#5a5f66' : '#80868f'); g.addColorStop(0.5, on ? '#3a3e44' : '#4d5259'); g.addColorStop(1, '#25282c');
  ctx.globalAlpha = 0.85; shape(); ctx.fillStyle = g; ctx.fill(); ctx.globalAlpha = 1;
  // 고무 홈
  ctx.save(); shape(); ctx.clip();
  ctx.fillStyle = 'rgba(15,15,18,0.75)';
  for (let ry = y + 14; ry < y + h - 26; ry += 12) rrect(ctx, x + 10, ry, w - 20, 6, 3), ctx.fill();
  if (on) { ctx.fillStyle = `rgba(${accent},0.25)`; ctx.fillRect(x, y, w, h); }
  ctx.restore();
  shape(); ctx.strokeStyle = on ? `rgb(${accent})` : 'rgba(255,255,255,0.45)'; ctx.lineWidth = 2; ctx.stroke();
  hudText(b.label, x + w / 2, y + h - 13, 12, on ? `rgb(${accent})` : '#e8eaee', 'center', 900, 'middle');
}

// 핸들: 누른 위치만큼 돌아감. 양 끝은 드리프트 구간
function drawSteerWheel() {
  const b = steerBar(), half = b.w / 2, dz = half * (1 - DRIFT_ZONE);
  const pos = touchSteerPos, drifting = touchKeys.Space && pos !== 0;
  // 터치 영역 바탕 + 양끝 드리프트 구간
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  rrect(ctx, b.x, b.y, b.w, b.h, 18); ctx.fill();
  for (const side of [-1, 1]) {
    const zx = side < 0 ? b.x : b.x + b.w - dz, act = drifting && Math.sign(pos) === side;
    ctx.save(); rrect(ctx, b.x, b.y, b.w, b.h, 18); ctx.clip();
    ctx.fillStyle = act ? 'rgba(127,216,255,0.4)' : 'rgba(127,216,255,0.13)';
    ctx.fillRect(zx, b.y, dz, b.h);
    if (act && car.spinK > 0) {   // 계속 밀고 있으면 아래에서 차오르는 스핀 게이지
      const fh = b.h * car.spinK;
      ctx.fillStyle = car.spinK >= 1 ? 'rgba(255,127,216,0.6)' : 'rgba(183,140,255,0.5)';
      ctx.fillRect(zx, b.y + b.h - fh, dz, fh);
    }
    ctx.restore();
    ctx.save(); ctx.translate(zx + dz / 2, b.y + b.h / 2); ctx.rotate(side * Math.PI / 2);
    hudText('드리프트', 0, 0, 10, act ? '#fff' : 'rgba(200,236,255,0.75)', 'center', 900, 'middle');
    ctx.restore();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 2;
  rrect(ctx, b.x, b.y, b.w, b.h, 18); ctx.stroke();
  hudText('◀', b.x + dz + 12, b.y + b.h / 2, 18, 'rgba(255,255,255,0.45)', 'center', 900, 'middle');
  hudText('▶', b.x + b.w - dz - 12, b.y + b.h / 2, 18, 'rgba(255,255,255,0.45)', 'center', 900, 'middle');
  // 가운데 직진 구간
  const cw = half * STEER_CENTER;
  ctx.fillStyle = pos && !touchSteer ? 'rgba(255,204,51,0.22)' : 'rgba(255,255,255,0.06)';
  ctx.fillRect(b.cx - cw, b.y, cw * 2, b.h);
  // 누른 위치 표시
  if (pos) {
    ctx.fillStyle = drifting ? '#7fd8ff' : '#ffcc33';
    ctx.fillRect(b.cx + pos * half - 2, b.y + 8, 4, b.h - 16);
  }
  // 핸들 본체
  const cx = b.cx, cy = b.y + b.h / 2, R = Math.min(half - dz - 26, b.h / 2 - 14);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(touchSteer * Math.PI * 0.5 + (drifting ? Math.sign(pos) * 0.35 : 0));
  ctx.globalAlpha = 0.9;
  // 스포크 (좌·우·아래)
  ctx.strokeStyle = '#3a3d42'; ctx.lineCap = 'round'; ctx.lineWidth = 10;
  for (const a of [Math.PI, 0, Math.PI / 2]) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R); ctx.stroke(); }
  // 림
  ctx.strokeStyle = '#1e2024'; ctx.lineWidth = 13; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = pos ? (drifting ? 'rgba(127,216,255,0.8)' : 'rgba(232,163,61,0.8)') : 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R + 6, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R - 6, 0, Math.PI * 2); ctx.stroke();
  // 12시 방향 표시
  ctx.strokeStyle = '#ffcc33'; ctx.lineWidth = 13; ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.arc(0, 0, R, -Math.PI / 2 - 0.12, -Math.PI / 2 + 0.12); ctx.stroke();
  // 허브
  ctx.fillStyle = '#2a2d32'; ctx.beginPath(); ctx.arc(0, 0, R * 0.32, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.lineCap = 'butt';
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

