'use strict';
// =====================================================================
//  엔진: 스프라이트 (좀비 / 차량을 음영·질감이 있는 이미지로 미리 그려 캐시)
//  매 프레임 도형을 새로 그리지 않고 drawImage 로 재사용 → 사실적이면서 빠름
// =====================================================================
const SPR_SCALE = 2.5;   // 스프라이트 해상도 배율 (확대해도 선명하게)
const spriteCache = {};

// 좀비 타입별 피부색 / 머리카락색
const ZOMBIE_SKIN = {
  walker:  { skin: '#a3b48c', hair: '#3a3226' },
  runner:  { skin: '#b8a690', hair: '#2a1e16' },
  bloater: { skin: '#c9c47a', hair: '#5a5228' },
  tank:    { skin: '#8a9c70', hair: '#1e241a' },
  spitter: { skin: '#b0a2c2', hair: '#2e2240' },
  elite:   { skin: '#9a7470', hair: '#1a0c0c' },
};

function shade(hex, k) {   // k>0 밝게, k<0 어둡게
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g2 = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k));
  r = f(r); g2 = f(g2); b = f(b);
  return `rgb(${r},${g2},${b})`;
}

function seededRand(seed) {
  let s = seed | 0;
  return () => { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 8) & 0xffff) / 65536; };
}

function newSpriteCanvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * SPR_SCALE); cv.height = Math.ceil(h * SPR_SCALE);
  const c = cv.getContext('2d');
  c.scale(SPR_SCALE, SPR_SCALE);
  c.translate(w / 2, h / 2);
  return { cv, c, w, h };
}

// 흰색 실루엣 (피격 번쩍임)
function whiteOverlay(c, w, h) {
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.fillRect(-w / 2, -h / 2, w, h);
  c.globalCompositeOperation = 'source-over';
}

// ---------- 좀비 몸통 (팔 제외, +x 방향을 봄) ----------
function zombieSprite(type, carry, variant, flash) {
  const key = `z|${type}|${carry || ''}|${variant}|${flash ? 1 : 0}`;
  if (spriteCache[key]) return spriteCache[key];
  const def = ZT[type], r = def.r;
  const pal = ZOMBIE_SKIN[type] || ZOMBIE_SKIN.walker;
  const cloth0 = carry ? CARRIER[carry].color : def.color;
  const rnd = seededRand(type.length * 977 + variant * 131 + (carry ? 7 : 0));
  const cloth = variant === 1 ? shade(cloth0, -0.15) : variant === 2 ? shade(cloth0, 0.1) : cloth0;
  const size = r * 2.6;
  const { cv, c } = newSpriteCanvas(size, size);

  // 어깨/몸통: 옆으로 넓은 타원 + 입체 음영
  const bw = type === 'bloater' ? r * 0.95 : type === 'tank' || type === 'elite' ? r * 0.8 : r * 0.68;
  const bh = type === 'bloater' ? r * 1.0 : r * 1.02;
  let gr = c.createRadialGradient(-bw * 0.35, -bh * 0.35, r * 0.1, 0, 0, r * 1.1);
  gr.addColorStop(0, shade(cloth, 0.28)); gr.addColorStop(0.55, cloth); gr.addColorStop(1, shade(cloth, -0.45));
  c.fillStyle = gr;
  c.beginPath(); c.ellipse(-r * 0.08, 0, bw, bh, 0, 0, Math.PI * 2); c.fill();

  // 찢어진 옷 / 핏자국 / 얼룩
  for (let i = 0; i < 4; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * r * 0.7;
    c.fillStyle = rnd() < 0.55 ? `rgba(110,10,10,${0.45 + rnd() * 0.3})` : `rgba(20,15,10,${0.3 + rnd() * 0.25})`;
    c.beginPath(); c.ellipse(Math.cos(a) * d * 0.7, Math.sin(a) * d, r * (0.12 + rnd() * 0.18), r * (0.08 + rnd() * 0.12), rnd() * 3, 0, Math.PI * 2); c.fill();
  }
  // 타입별 디테일
  if (type === 'bloater') {
    for (let i = 0; i < 6; i++) {   // 부풀어 오른 종기
      const a = rnd() * Math.PI * 2, d = r * (0.3 + rnd() * 0.5);
      const px = Math.cos(a) * d * 0.8 - r * 0.1, py = Math.sin(a) * d;
      const pr = r * (0.09 + rnd() * 0.08);
      const pg = c.createRadialGradient(px - pr * 0.3, py - pr * 0.3, 0, px, py, pr);
      pg.addColorStop(0, '#f4f7a0'); pg.addColorStop(1, '#9a9a2a');
      c.fillStyle = pg; c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
    }
  } else if (type === 'tank' || type === 'elite') {
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.4;   // 근육 / 갑옷 판 라인
    c.beginPath(); c.moveTo(-r * 0.05, -bh * 0.8); c.lineTo(-r * 0.05, bh * 0.8); c.stroke();
    c.beginPath(); c.arc(-r * 0.05, -bh * 0.45, r * 0.32, -0.3, 1.6); c.stroke();
    c.beginPath(); c.arc(-r * 0.05, bh * 0.45, r * 0.32, -1.6, 0.3); c.stroke();
    if (type === 'elite') {   // 등에 돋은 뼈 가시
      c.fillStyle = '#e8dcc0';
      for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-bw * 0.6, i * r * 0.3 - 3); c.lineTo(-bw * 1.15, i * r * 0.3); c.lineTo(-bw * 0.6, i * r * 0.3 + 3); c.closePath(); c.fill(); }
    }
  } else if (type === 'spitter') {
    c.fillStyle = 'rgba(165,224,74,0.7)';   // 흘러내린 산성 침
    c.beginPath(); c.ellipse(r * 0.35, r * 0.15, r * 0.25, r * 0.12, 0.4, 0, Math.PI * 2); c.fill();
  } else if (type === 'runner') {
    c.fillStyle = shade(cloth, -0.35);   // 후드
    c.beginPath(); c.ellipse(-r * 0.2, 0, r * 0.35, r * 0.55, 0, 0, Math.PI * 2); c.fill();
  }
  c.strokeStyle = 'rgba(5,5,5,0.9)'; c.lineWidth = 1.6;
  c.beginPath(); c.ellipse(-r * 0.08, 0, bw, bh, 0, 0, Math.PI * 2); c.stroke();

  // 머리: 피부 음영 + 머리카락 + 상처
  const hr = r * (type === 'bloater' ? 0.42 : 0.48), hx = r * 0.18;
  gr = c.createRadialGradient(hx - hr * 0.35, -hr * 0.4, hr * 0.1, hx, 0, hr * 1.1);
  gr.addColorStop(0, shade(pal.skin, 0.3)); gr.addColorStop(0.6, pal.skin); gr.addColorStop(1, shade(pal.skin, -0.45));
  c.fillStyle = gr; c.beginPath(); c.arc(hx, 0, hr, 0, Math.PI * 2); c.fill();
  c.fillStyle = pal.hair;   // 뒤통수 머리카락 (듬성듬성)
  c.beginPath(); c.arc(hx - hr * 0.15, 0, hr * 0.92, Math.PI * 0.6, Math.PI * 1.4); c.fill();
  for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(hx - hr * 0.1 + rnd() * hr * 0.4, (rnd() - 0.5) * hr * 1.2, hr * 0.18, 0, Math.PI * 2); c.fill(); }
  c.fillStyle = 'rgba(120,15,15,0.7)';   // 상처
  c.beginPath(); c.ellipse(hx + hr * 0.2, (rnd() - 0.5) * hr, hr * 0.25, hr * 0.12, rnd() * 3, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(0,0,0,0.45)';      // 눈두덩 그림자
  c.beginPath(); c.ellipse(hx + hr * 0.55, 0, hr * 0.22, hr * 0.55, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(5,5,5,0.9)'; c.lineWidth = 1.4;
  c.beginPath(); c.arc(hx, 0, hr, 0, Math.PI * 2); c.stroke();

  if (flash) whiteOverlay(c, size, size);
  return (spriteCache[key] = { cv, size, cloth, skin: pal.skin });
}

// ---------- 차량 (+x 방향이 앞) ----------
function carSprite(kind, paint = '#e8a33d') {   // kind: 'normal' | 'dead' | 'white', paint: 차체 색
  const key = 'car|' + kind + '|' + paint;
  if (spriteCache[key]) return spriteCache[key];
  const L = 46, W = 24, pad = 8;
  const { cv, c } = newSpriteCanvas(L + pad * 2, W + pad * 2);
  const dead = kind === 'dead';
  const base = dead ? '#3a3330' : paint;

  // 차체: 가로 방향 금속 음영
  let gr = c.createLinearGradient(0, -W / 2, 0, W / 2);
  gr.addColorStop(0, shade(base, -0.45)); gr.addColorStop(0.2, shade(base, -0.05)); gr.addColorStop(0.45, shade(base, 0.3));
  gr.addColorStop(0.6, base); gr.addColorStop(1, shade(base, -0.5));
  c.fillStyle = gr; rrect(c, -L / 2, -W / 2, L, W, 6); c.fill();
  // 보닛 (앞쪽) 과 트렁크 음영
  c.fillStyle = 'rgba(0,0,0,0.12)'; rrect(c, L / 2 - 14, -W / 2 + 2, 12, W - 4, 3); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 0.8;
  c.beginPath(); c.moveTo(L / 2 - 12, -3); c.lineTo(L / 2 - 4, -3); c.moveTo(L / 2 - 12, 3); c.lineTo(L / 2 - 4, 3); c.stroke();   // 보닛 라인
  // 앞유리: 어두운 유리 + 반사광
  gr = c.createLinearGradient(L / 2 - 20, 0, L / 2 - 14, 0);
  gr.addColorStop(0, dead ? '#111' : '#14202c'); gr.addColorStop(1, dead ? '#222' : '#40607e');
  c.fillStyle = gr;
  c.beginPath(); c.moveTo(L / 2 - 20, -W / 2 + 3.5); c.lineTo(L / 2 - 14, -W / 2 + 2.5); c.lineTo(L / 2 - 14, W / 2 - 2.5); c.lineTo(L / 2 - 20, W / 2 - 3.5); c.closePath(); c.fill();
  if (!dead) { c.strokeStyle = 'rgba(255,255,255,0.45)'; c.lineWidth = 1; c.beginPath(); c.moveTo(L / 2 - 18, -W / 2 + 5); c.lineTo(L / 2 - 15.5, -1); c.stroke(); }
  // 지붕
  gr = c.createLinearGradient(0, -W / 2 + 3, 0, W / 2 - 3);
  gr.addColorStop(0, shade(base, -0.3)); gr.addColorStop(0.4, shade(base, 0.2)); gr.addColorStop(1, shade(base, -0.4));
  c.fillStyle = gr; rrect(c, -L / 2 + 9, -W / 2 + 3, 20, W - 6, 4); c.fill();
  c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 0.8;   // 루프랙
  c.beginPath(); c.moveTo(-L / 2 + 11, -W / 2 + 5.5); c.lineTo(-L / 2 + 27, -W / 2 + 5.5); c.moveTo(-L / 2 + 11, W / 2 - 5.5); c.lineTo(-L / 2 + 27, W / 2 - 5.5); c.stroke();
  // 뒷유리
  c.fillStyle = dead ? '#151515' : '#1c2a38'; rrect(c, -L / 2 + 4, -W / 2 + 4.5, 4.5, W - 9, 1.5); c.fill();
  // 문 라인
  c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 0.7;
  c.beginPath(); c.moveTo(-L / 2 + 14, -W / 2 + 0.6); c.lineTo(-L / 2 + 14, -W / 2 + 3); c.moveTo(-L / 2 + 14, W / 2 - 0.6); c.lineTo(-L / 2 + 14, W / 2 - 3); c.stroke();
  // 사이드미러
  c.fillStyle = shade(base, -0.3);
  c.fillRect(L / 2 - 19, -W / 2 - 2.2, 3, 2.4); c.fillRect(L / 2 - 19, W / 2 - 0.2, 3, 2.4);
  // 헤드라이트 / 후미등
  c.fillStyle = dead ? '#333' : '#fff8d0';
  rrect(c, L / 2 - 3, -W / 2 + 2, 3, 5, 1); c.fill(); rrect(c, L / 2 - 3, W / 2 - 7, 3, 5, 1); c.fill();
  c.fillStyle = dead ? '#2a1010' : '#7a1a1a';
  c.fillRect(-L / 2, -W / 2 + 2, 2.5, 5); c.fillRect(-L / 2, W / 2 - 7, 2.5, 5);
  // 흙 / 긁힘 / (파괴 시) 그을음
  const rnd = seededRand(dead ? 99 : 42);
  for (let i = 0; i < 10; i++) {
    c.strokeStyle = dead ? `rgba(0,0,0,${0.3 + rnd() * 0.4})` : `rgba(70,45,20,${0.2 + rnd() * 0.25})`;
    c.lineWidth = 0.6 + rnd();
    const x = -L / 2 + rnd() * L, y = (rnd() < 0.5 ? -1 : 1) * (W / 2 - rnd() * 4);
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + (rnd() - 0.5) * 8, y + (rnd() - 0.5) * 2); c.stroke();
  }
  if (dead) for (let i = 0; i < 8; i++) { c.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.3})`; c.beginPath(); c.arc(-L / 2 + rnd() * L, (rnd() - 0.5) * W, 2 + rnd() * 5, 0, Math.PI * 2); c.fill(); }
  // 외곽선
  c.strokeStyle = '#050505'; c.lineWidth = 1.8; rrect(c, -L / 2, -W / 2, L, W, 6); c.stroke();
  if (kind === 'white') whiteOverlay(c, L + pad * 2, W + pad * 2);
  return (spriteCache[key] = { cv, w: L + pad * 2, h: W + pad * 2 });
}
