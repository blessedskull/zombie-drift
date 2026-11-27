'use strict';
// =====================================================================
//  엔진: 캔버스 / 화면 크기 (모바일 세로 해상도)
// =====================================================================
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
// 모바일 세로 화면: 논리 해상도 폭 450 고정, 높이는 9:16 ~ 9:19.5 사이에서 기기에 맞춤
const GAME_W = 450, GAME_H_MIN = 800, GAME_H_MAX = 975;
let VW = GAME_W, VH = GAME_H_MIN, DPR = 1, SCALE = 1;
function resize() {
  VW = GAME_W;
  VH = Math.round(clampN(innerHeight / innerWidth * GAME_W, GAME_H_MIN, GAME_H_MAX));
  SCALE = Math.min(innerWidth / VW, innerHeight / VH);
  const cw = Math.floor(VW * SCALE), ch = Math.floor(VH * SCALE);
  const pr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(cw * pr); canvas.height = Math.floor(ch * pr);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  DPR = canvas.width / VW;
}
function clampN(v, a, b) { return v < a ? a : v > b ? b : v; }
addEventListener('resize', resize);
resize();

