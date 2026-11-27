'use strict';
// =====================================================================
//  월드 (지면 캔버스: 스키드 자국/핏자국/시체가 영구적으로 남음)
// =====================================================================
const ground = document.createElement('canvas');
ground.width = ground.height = WORLD;
const g = ground.getContext('2d');
// 흔적 레이어 (시체 / 핏자국 / 폭발 그을음): 바닥 위에 겹쳐 그리고 서서히 지워짐
const gore = document.createElement('canvas');
gore.width = gore.height = WORLD;
const gc = gore.getContext('2d');
let goreFadeT = 0;

function fadeGore(dt) {
  goreFadeT += dt;
  if (goreFadeT < GORE_FADE.every) return;
  goreFadeT = 0;
  gc.save();
  gc.globalCompositeOperation = 'destination-out';
  gc.fillStyle = `rgba(0,0,0,${GORE_FADE.amount})`;
  gc.fillRect(0, 0, WORLD, WORLD);
  gc.restore();
}
let buildings = [];

let props = [];   // 묘비 등 부서지는 소품
let trees = [];   // 죽은 나무 (줄기만 충돌, 가지는 위에 그려짐)

function genWorld(seed) {
  gc.clearRect(0, 0, WORLD, WORLD);
  const r = mulberry32(seed);
  buildings = []; props = []; trees = [];
  const nearCenter = (x, y, d) => Math.hypot(x - WORLD / 2, y - WORLD / 2) < d;

  // 바닥: 흙
  g.fillStyle = '#2b2620';
  g.fillRect(0, 0, WORLD, WORLD);
  // 잔디 / 흙 얼룩
  for (let i = 0; i < 900; i++) {
    const x = r() * WORLD, y = r() * WORLD, rad = 20 + r() * 90;
    const grass = r() < 0.6;
    g.fillStyle = grass
      ? `rgba(${40 + r() * 15 | 0},${55 + r() * 20 | 0},${30 + r() * 10 | 0},${0.25 + r() * 0.3})`
      : `rgba(${70 + r() * 20 | 0},${58 + r() * 15 | 0},${42 + r() * 10 | 0},${0.2 + r() * 0.25})`;
    g.beginPath(); g.ellipse(x, y, rad, rad * (0.5 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2); g.fill();
  }
  // 흙길
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let k = 0; k < 7; k++) {
    let x = r() * WORLD, y = r() * WORLD, a = r() * Math.PI * 2;
    const w = 50 + r() * 40;
    const pts = [[x, y]];
    for (let s = 0; s < 60; s++) { a += (r() - 0.5) * 0.6; x += Math.cos(a) * 50; y += Math.sin(a) * 50; pts.push([x, y]); }
    for (const [col, lw] of [['rgba(95,78,55,0.45)', w], ['rgba(60,48,34,0.35)', 6]]) {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
      for (const p of pts) g.lineTo(p[0], p[1]);
      g.stroke();
    }
  }
  // 잔 노이즈
  for (let i = 0; i < 14000; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.12})` : `rgba(255,240,200,${r() * 0.05})`;
    const s = r() * 4 + 1;
    g.fillRect(r() * WORLD, r() * WORLD, s, s);
  }
  // 진흙 웅덩이
  for (let i = 0; i < 40; i++) {
    const x = r() * WORLD, y = r() * WORLD, rad = 25 + r() * 50, rot = r() * Math.PI;
    g.fillStyle = 'rgba(28,20,12,0.6)';
    g.beginPath(); g.ellipse(x, y, rad, rad * 0.6, rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(120,140,130,0.08)';
    g.beginPath(); g.ellipse(x - rad * 0.2, y - rad * 0.15, rad * 0.5, rad * 0.25, rot, 0, Math.PI * 2); g.fill();
  }

  // ---- 사실적 질감 레이어 ----
  // 넓은 명암 얼룩 (지형의 높낮이 / 습기)
  for (let i = 0; i < 70; i++) {
    const x = r() * WORLD, y = r() * WORLD, rad = 150 + r() * 350;
    const dark = r() < 0.55;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, dark ? 'rgba(10,8,5,0.22)' : 'rgba(120,105,80,0.10)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // 갈라진 땅
  g.lineCap = 'round';
  for (let i = 0; i < 160; i++) {
    let x = r() * WORLD, y = r() * WORLD, a = r() * Math.PI * 2;
    g.strokeStyle = `rgba(12,9,6,${0.25 + r() * 0.25})`; g.lineWidth = 0.8 + r() * 1.2;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 6 + r() * 8; s++) { a += (r() - 0.5) * 1.2; x += Math.cos(a) * (6 + r() * 10); y += Math.sin(a) * (6 + r() * 10); g.lineTo(x, y); }
    g.stroke();
  }
  // 풀 포기 (가는 잎 여러 가닥)
  for (let i = 0; i < 7000; i++) {
    const x = r() * WORLD, y = r() * WORLD, n = 3 + (r() * 4 | 0);
    const tone = r();
    g.strokeStyle = tone < 0.5 ? `rgba(${55 + r() * 25 | 0},${70 + r() * 30 | 0},${35 + r() * 15 | 0},0.55)` : `rgba(${85 + r() * 25 | 0},${80 + r() * 20 | 0},${45 + r() * 15 | 0},0.5)`;
    g.lineWidth = 0.9;
    g.beginPath();
    for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.6, l = 3 + r() * 6; g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); }
    g.stroke();
  }
  // 자갈 (하이라이트 + 그림자로 입체감)
  for (let i = 0; i < 2600; i++) {
    const x = r() * WORLD, y = r() * WORLD, s = 1.2 + r() * 3.2, c0 = 70 + r() * 50 | 0;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.ellipse(x + s * 0.4, y + s * 0.4, s, s * 0.75, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = `rgb(${c0},${c0 - 6},${c0 - 14})`; g.beginPath(); g.ellipse(x, y, s, s * 0.75, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,245,220,0.25)'; g.beginPath(); g.arc(x - s * 0.3, y - s * 0.3, s * 0.35, 0, Math.PI * 2); g.fill();
  }
  // 낙엽 / 잔해
  for (let i = 0; i < 1800; i++) {
    const x = r() * WORLD, y = r() * WORLD;
    g.fillStyle = `rgba(${60 + r() * 40 | 0},${40 + r() * 20 | 0},${20 + r() * 10 | 0},${0.4 + r() * 0.3})`;
    g.beginPath(); g.ellipse(x, y, 2 + r() * 2.5, 1 + r() * 1.2, r() * Math.PI, 0, Math.PI * 2); g.fill();
  }

  const addProp = (x, y, ang) => {
    if (x < 40 || y < 40 || x > WORLD - 40 || y > WORLD - 40 || nearCenter(x, y, 320)) return;
    // 무덤 봉분
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = 'rgba(55,42,28,0.65)'; rrect(g, -13, 6, 26, 40, 8); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.15)'; rrect(g, -9, 10, 18, 32, 6); g.fill();
    g.restore();
    const p = r();
    props.push({ x, y, ang, kind: p < 0.2 ? 'cross' : p < 0.28 ? 'obelisk' : 'stone', r: 11, shade: 110 + r() * 50 | 0, broken: false });
  };

  // 묘역: 줄 맞춘 무덤 구역
  for (let sct = 0; sct < 16; sct++) {
    const cx = 200 + r() * (WORLD - 400), cy = 200 + r() * (WORLD - 400);
    const rows = 3 + Math.floor(r() * 4), cols = 4 + Math.floor(r() * 7);
    const sx = 58 + r() * 16, sy = 75 + r() * 15, ang = (r() - 0.5) * 0.5;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        if (r() < 0.15) continue;
        const lx = (j - (cols - 1) / 2) * sx, ly = (i - (rows - 1) / 2) * sy;
        addProp(cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, ang + (r() - 0.5) * 0.25);
      }
    }
  }
  // 흩어진 무덤
  for (let i = 0; i < 120; i++) addProp(r() * WORLD, r() * WORLD, (r() - 0.5) * 0.8);

  // 뼈 / 해골
  for (let i = 0; i < 90; i++) {
    const x = r() * WORLD, y = r() * WORLD;
    g.save(); g.translate(x, y); g.rotate(r() * Math.PI * 2);
    g.fillStyle = 'rgba(210,200,175,0.55)';
    if (r() < 0.35) {
      g.beginPath(); g.arc(0, 0, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(20,15,10,0.7)'; g.fillRect(-3, -1, 2, 2); g.fillRect(1, -1, 2, 2);
    } else {
      g.fillRect(-8, -1.2, 16, 2.4);
      g.beginPath(); g.arc(-8, 0, 2.2, 0, Math.PI * 2); g.arc(8, 0, 2.2, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  // 죽은 나무
  for (let k = 0, guard = 0; k < 24 && guard < 200; guard++) {
    const x = 120 + r() * (WORLD - 240), y = 120 + r() * (WORLD - 240);
    if (nearCenter(x, y, 400)) continue;
    if (props.some((p) => Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 60)) continue;
    const segs = [];
    const branch = (bx, by, a, len, w, depth) => {
      const ex = bx + Math.cos(a) * len, ey = by + Math.sin(a) * len;
      segs.push([bx, by, ex, ey, w]);
      if (depth <= 0) return;
      const nb = 2 + (r() < 0.4 ? 1 : 0);
      for (let i = 0; i < nb; i++) branch(ex, ey, a + (r() - 0.5) * 1.2, len * (0.55 + r() * 0.2), w * 0.6, depth - 1);
    };
    const main = 4 + Math.floor(r() * 3);
    for (let i = 0; i < main; i++) branch(0, 0, (i / main) * Math.PI * 2 + r() * 0.6, 35 + r() * 30, 7, 3);
    trees.push({ x, y, segs });   // 장식 전용 (충돌 없음)
    g.fillStyle = 'rgba(20,16,12,0.5)';
    g.beginPath(); g.arc(x + 4, y + 4, 22, 0, Math.PI * 2); g.fill();
  }
}

