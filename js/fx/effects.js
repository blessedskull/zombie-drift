'use strict';
// =====================================================================
//  이펙트: 파티클 / 연기 / 핏자국 / 떠오르는 텍스트
// =====================================================================
let blasts = [];   // 화염구 / 충격파 / 총구 화염 (가산 합성으로 밝게)

// 폭발 이펙트 묶음: 섬광 + 화염구 + 충격파 + 불꽃 파편 + 연기
function spawnExplosion(x, y, radius, palette = 'fire') {
  const cols = palette === 'acid' ? ['#e8f060', '#b8d040', '#ffffff', '#8aa030'] : ['#fff3c0', '#ffd24a', '#ff8a2a', '#ff4a1a'];
  blasts.push({ kind: 'flash', x, y, r: radius * 1.6, life: 0.12, max: 0.12 });
  blasts.push({ kind: 'fire', x, y, r: radius * 0.75, life: 0.4, max: 0.4, pal: palette });
  blasts.push({ kind: 'ring', x, y, r: radius * 0.3, grow: radius * 3.2, life: 0.35, max: 0.35, pal: palette });
  for (let i = 0; i < 34; i++) {
    const a = rand(Math.PI * 2), s = rand(120, 520) * (radius / 90);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.3, 0.7), max: 0.7, size: rand(3, 7), color: cols[randInt(0, 3)], glow: true });
  }
  for (let i = 0; i < 10; i++) {   // 파편 (어두운 조각)
    const a = rand(Math.PI * 2), s = rand(150, 400);
    particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.4, 0.8), max: 0.8, size: rand(2, 4), color: '#2a2420' });
  }
  for (let i = 0; i < 6; i++) smokes.push({ x: x + rand(-radius, radius) * 0.4, y: y + rand(-radius, radius) * 0.4, vx: rand(-30, 30), vy: rand(-30, 30), r: rand(16, 28) * (radius / 90), life: rand(1, 1.6), max: 1.6, dark: true });
}

function floatText(x, y, txt, color = '#fff', size = 18) { texts.push({ x, y, txt, color, size, life: 1.1, max: 1.1 }); }

function bloodDecal(x, y, vx, vy, big) {
  const sp = Math.hypot(vx, vy) || 1, dx = vx / sp, dy = vy / sp;
  const k = big ? 1.6 : 1;
  for (let i = 0; i < 9; i++) {
    const t = rand(0, 50) * k;
    gc.fillStyle = `rgba(${90 + rand(40) | 0},8,8,${rand(0.35, 0.65)})`;
    gc.beginPath();
    gc.arc(x + dx * t + rand(-10, 10) * k, y + dy * t + rand(-10, 10) * k, rand(3, 10) * k, 0, Math.PI * 2);
    gc.fill();
  }
}

// 큰 피 튀김: 중앙 피 웅덩이 + 사방으로 뻗는 핏줄기 + 방울 (부머 폭발 등)
function bloodSplatter(x, y, radius) {
  const pool = gc.createRadialGradient(x, y, 0, x, y, radius * 0.45);
  pool.addColorStop(0, 'rgba(75,4,4,0.85)'); pool.addColorStop(0.7, 'rgba(100,8,8,0.6)'); pool.addColorStop(1, 'rgba(100,8,8,0)');
  gc.fillStyle = pool;
  gc.beginPath(); gc.arc(x, y, radius * 0.45, 0, Math.PI * 2); gc.fill();
  gc.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const a = rand(Math.PI * 2), len = radius * rand(0.4, 1.05);
    const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    // 핏줄기 (끝으로 갈수록 가늘게)
    gc.strokeStyle = `rgba(${95 + rand(40) | 0},6,6,${rand(0.5, 0.8)})`;
    gc.lineWidth = rand(3, 7);
    gc.beginPath(); gc.moveTo(x + Math.cos(a) * radius * 0.2, y + Math.sin(a) * radius * 0.2); gc.lineTo(ex, ey); gc.stroke();
    gc.fillStyle = `rgba(${90 + rand(40) | 0},6,6,${rand(0.55, 0.85)})`;
    gc.beginPath(); gc.arc(ex, ey, rand(3, 7), 0, Math.PI * 2); gc.fill();
  }
  for (let i = 0; i < 40; i++) {   // 흩뿌려진 방울
    const a = rand(Math.PI * 2), d = radius * Math.sqrt(rand(0.05, 1.2));
    gc.fillStyle = `rgba(${85 + rand(45) | 0},6,6,${rand(0.45, 0.8)})`;
    gc.beginPath(); gc.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rand(1.5, 5), 0, Math.PI * 2); gc.fill();
  }
  // 부머 체액 (노란 얼룩 약간)
  for (let i = 0; i < 8; i++) {
    const a = rand(Math.PI * 2), d = radius * rand(0.1, 0.6);
    gc.fillStyle = `rgba(150,150,40,${rand(0.25, 0.4)})`;
    gc.beginPath(); gc.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rand(4, 10), 0, Math.PI * 2); gc.fill();
  }
}

function updateFx(dt) {
  for (const p of particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.grow) p.size += dt * 22;   // 분사 줄기: 감속 없이 뻗어가며 퍼짐
    else { p.vx *= Math.exp(-3 * dt); p.vy *= Math.exp(-3 * dt); }
  }
  particles = particles.filter((p) => p.life > 0);
  for (const s of smokes) { s.x += s.vx * dt; s.y += s.vy * dt; s.r += dt * (s.flash ? 200 : 22); s.life -= dt; }
  smokes = smokes.filter((s) => s.life > 0);
  for (const b of blasts) { b.life -= dt; if (b.grow) b.r += b.grow * dt; }
  blasts = blasts.filter((b) => b.life > 0);
  for (const t of texts) { t.y -= dt * 40; t.life -= dt; }
  texts = texts.filter((t) => t.life > 0);
  shake = Math.max(0, shake - dt * 40);
}

// ---------- 렌더 ----------
function drawSmoke(s) {
  const t = s.life / s.max;
  let c0;
  if (s.flash) c0 = `255,200,90,${t * 0.5}`;
  else c0 = s.dark ? `28,26,24,${t * 0.55}` : `210,210,205,${t * 0.28}`;
  const gr = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, s.r);
  gr.addColorStop(0, `rgba(${c0})`); gr.addColorStop(1, `rgba(${c0.split(',').slice(0, 3).join(',')},0)`);
  ctx.fillStyle = gr;
  ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
}

function drawParticle(p) {
  ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
  ctx.fillStyle = p.color;
  if (p.glow) { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2); ctx.fill(); }
  else ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
}

// 파티클: 일반 → 발광(가산 합성, 후광 포함) 순서로 그림
function drawParticles(vis) {
  for (const p of particles) if (!p.glow && vis(p.x, p.y, 20)) drawParticle(p);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    if (!p.glow || !vis(p.x, p.y, 30)) continue;
    const a = clamp(p.life / p.max, 0, 1);
    ctx.globalAlpha = a * 0.35; ctx.fillStyle = p.color;           // 후광
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a;                                             // 심
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2); ctx.fill();
  }
  for (const b of blasts) drawBlast(b);
  ctx.restore();
  ctx.globalAlpha = 1;
}

function drawBlast(b) {
  const t = clamp(b.life / b.max, 0, 1);
  if (b.kind === 'flash') {
    const gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    gr.addColorStop(0, `rgba(255,250,230,${0.9 * t})`); gr.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.globalAlpha = 1; ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  } else if (b.kind === 'fire') {
    const r = b.r * (1.25 - t * 0.35);
    const gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
    if (b.pal === 'acid') { gr.addColorStop(0, `rgba(250,255,200,${t})`); gr.addColorStop(0.4, `rgba(200,230,70,${0.8 * t})`); gr.addColorStop(1, 'rgba(90,120,20,0)'); }
    else { gr.addColorStop(0, `rgba(255,255,220,${t})`); gr.addColorStop(0.35, `rgba(255,190,60,${0.85 * t})`); gr.addColorStop(0.7, `rgba(255,80,20,${0.55 * t})`); gr.addColorStop(1, 'rgba(120,20,0,0)'); }
    ctx.globalAlpha = 1; ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
  } else if (b.kind === 'ring') {
    ctx.globalAlpha = t * 0.8;
    ctx.strokeStyle = b.pal === 'acid' ? '#d8f070' : '#ffd8a0'; ctx.lineWidth = 3 + t * 5;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke();
  } else if (b.kind === 'muzzle') {
    // 총구 화염: 앞으로 뻗은 별 모양 + 둥근 빛
    ctx.globalAlpha = t;
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.ang);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, b.r);
    gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.5, 'rgba(255,200,80,0.8)'); gr.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,230,150,0.9)';
    ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(b.r * 2.2, 0); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -1.5); ctx.lineTo(b.r * 0.9, -b.r * 0.8); ctx.lineTo(2, 0); ctx.lineTo(b.r * 0.9, b.r * 0.8); ctx.lineTo(0, 1.5); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (b.kind === 'spark') {
    ctx.globalAlpha = t;
    const gr = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(1, 'rgba(255,180,60,0)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawFloatText(t) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.globalAlpha = clamp((t.life / t.max) * 1.5, 0, 1);
  ctx.font = `800 ${t.size}px system-ui, sans-serif`;
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.strokeText(t.txt, t.x, t.y);
  ctx.fillStyle = t.color; ctx.fillText(t.txt, t.x, t.y);
}
