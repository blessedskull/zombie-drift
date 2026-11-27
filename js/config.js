'use strict';
// =====================================================================
//  튜닝 값 (밸런스 조절은 여기서)
// =====================================================================
const WORLD = 3000;          // 맵 크기 (사방이 막혀 있음)
const MAX_ZOMBIES = 420;
const CAM_ZOOM = 0.85;
// 시체/핏자국 흔적: every 초마다 남은 흔적을 amount 비율만큼 지움 → 약 20초에 걸쳐 서서히 사라짐
const GORE_FADE = { every: 0.4, amount: 0.05 };
// 배경 구분: 바닥(+흔적) 위에 덮는 어둡기. 클수록 배경이 어두워져 객체가 도드라짐
const GROUND_DIM = 0.38;       // 기본 카메라 줌 (작을수록 넓게 보임)

// 페이즈 설정
const PHASE = {
  quota: (p) => Math.round(25 + (p - 1) * 20 + (p - 1) * (p - 1) * 2),   // 다음 페이즈까지 처치 수 (후반 가파르게)
  population: (p) => Math.min(MAX_ZOMBIES, 120 + p * 30), // 맵 위 유지 좀비 수
  hordeSize: (p) => [8 + p, 16 + p * 2],               // 무리 크기 범위
  respawnEvery: 2.0,                                   // 무리 보충 간격(초)
  speedMul: (p) => Math.min(1.6, 1 + (p - 1) * 0.05),  // 페이즈별 좀비 이동 속도 배율
  hpMul: (p) => 1 + (p - 1) * 0.4,                    // 페이즈별 좀비 체력 배율 (hpScale 만큼 적용)
  dmgMul: (p) => 1 + (p - 1) * 0.05,                   // 페이즈별 좀비 공격력 배율 (물기/충돌/산성/폭발)
  typeWeights: (p) => ({
    walker: 10,
    runner: p >= 2 ? 2 + p : 0,
    bloater: p >= 3 ? 1 + p * 0.5 : 0,
    tank: p >= 4 ? 0.8 + p * 0.3 : 0,
    spitter: p >= 5 ? 1 + p * 0.3 : 0,
  }),
  newType: { 2: '러너 (빠름)', 3: '부머 (폭발)', 4: '탱크 (단단함)', 5: '스피터 (원거리 산성)' },
};

// 좀비 종류
// kill: 이 속도 이상으로 들이받아야 타격. 미만이면 좀비가 차를 공격
// aggro: 차가 이 거리 안에 들어오면 추격 시작
// hpScale: 페이즈 체력 증가 적용 비율 (부머는 한 방에 터져야 하므로 0)
// xp: 처치 시 떨어뜨리는 경험치
// ram: 차로 들이받을 때 차가 받는 충돌 피해 (범퍼 업그레이드로 감소)
const ZT = {
  walker:  { name: '워커',  hp: 1, hpScale: 1, r: 12, speed: 100, color: '#7fb04e', head: '#5e8a38', xp: 10, kill: 140, dps: 14, aggro: 320, ram: 3 },
  runner:  { name: '러너',  hp: 1, hpScale: 1, r: 11, speed: 220, color: '#d0654f', head: '#a4473a', xp: 15, kill: 140, dps: 12, aggro: 400, ram: 3 },
  bloater: { name: '부머',  hp: 1, hpScale: 0, r: 17, speed: 72,  color: '#d8dc52', head: '#a6a936', xp: 25, kill: 140, dps: 0,  aggro: 300, ram: 6 },
  tank:    { name: '탱크',  hp: 3, hpScale: 1, r: 19, speed: 66,  color: '#6a8f4a', head: '#4a6a33', xp: 50, kill: 260, dps: 28, aggro: 320, ram: 10, heavy: 0.55 },
  spitter: { name: '스피터', hp: 1, hpScale: 1, r: 12, speed: 115, color: '#9a6fd0', head: '#7550a8', xp: 30, kill: 140, dps: 10, aggro: 480, ram: 3 },
  // 정예: 페이즈마다 1마리, 무작위 스폰 없음. 끝까지 추격, 처치 시 무기상자+수리키트+대량 EXP
  elite:   { name: '정예',  hp: 10, hpScale: 1, r: 25, speed: 95, color: '#c8304c', head: '#7a1a2a', xp: 150, kill: 200, dps: 32, aggro: 900, ram: 12, heavy: 0.3, elite: true },
};
const RAM_SPEED_MUL = (sp) => 0.7 + Math.min(1, sp / 600) * 0.6;   // 빠를수록 충돌 피해 증가 (0.7 ~ 1.3배)
const zombieMaxHp = (type, p) => Math.max(1, Math.round(ZT[type].hp * (1 + (PHASE.hpMul(p) - 1) * ZT[type].hpScale)));
const DEAGGRO_DIST = 800;     // 이 거리 이상 멀어지면 추격 포기
const ALERT_RADIUS = 140;     // 한 마리가 추격 시작하면 주변 무리도 같이
const EXPLODE_SPEED = 470;    // 이 속도 이상으로 치면 터짐 (미만이면 날아감)
const BLOATER_RADIUS = 120;
const BLOATER_DMG = 25;
const BLOATER_HIT = 2;        // 부머 폭발이 주변 좀비에게 주는 피해

// 넉백 (차에 치였지만 죽지 않은 좀비)
const KNOCK = { power: 1.3, side: 0.9, tankMul: 0.55, stun: 0.7, friction: 3 };

// 경험치 & 콤보
const COMBO_WINDOW = 1.6;                      // 다음 처치까지 허용 시간
const COMBO_MIN = 5;                           // 보너스 최소 콤보
const COMBO_BONUS_CAP = 40;                   // 보너스 계산에 쓰는 최대 콤보 (무한 콤보 보너스 방지)
const comboBonus = (n) => (n >= COMBO_MIN ? Math.floor(Math.pow(Math.min(n, COMBO_BONUS_CAP), 1.5) * 1.5) : 0); // 5→16, 10→47, 40→379
const xpNeed = (lv) => Math.round(90 * Math.pow(1.3, lv - 1));  // 레벨 lv → lv+1 에 필요한 EXP
const XP_MAGNET = 170;                         // 경험치 구슬이 차에 빨려오는 거리
const XP_LIFE = 25;                            // 경험치 구슬 유지 시간(초)
const REPAIR_AMOUNT = 30;

// 특수 좀비 (아이템 운반): 스폰 시 확률로 지정, 색이 다르고 머리 위에 아이콘 표시
const CARRIER = {
  repair: { chance: 0.04,  color: '#5fe08a', head: '#2f9e5a', aura: '95,224,138',  label: '수리키트' },
  weapon: { chance: 0.035, color: '#ff9a3c', head: '#c2621a', aura: '255,154,60',  label: '무기' },
  airstrike: { chance: 0.012, color: '#ff3a5a', head: '#a01830', aura: '255,58,90', label: '공중 폭격' },
};

// 공중 폭격: 아이템을 먹은 자리에 warn 초 경고 후 폭탄 bombs 발을 interval 간격으로 투하 (차는 피해 없음)
const AIRSTRIKE = { warn: 1.2, bombs: 14, interval: 0.11, radius: 260, blast: 105, dmg: 5, dmgPerPhase: 0.6 };

// 무기 (차 앞에 장착, 자동 발사)
// 같은 무기를 중첩 획득하면: 장착 수가 maxMount 까지 늘어나고, 그 이후엔 파워가 증가
const WEAPONS = {
  machinegun: { name: '머신건',     icon: 'M', color: '#ffd34d', maxMount: 3, interval: 0.13, dmg: 1,   speed: 950,  life: 0.55, range: 520 },
  saw:        { name: '톱니바퀴',   icon: 'S', color: '#cfd3da', maxMount: 2, tick: 0.15,     dmg: 1,   radius: 16 },
  grenade:    { name: '유탄',       icon: 'G', color: '#ff7a3d', maxMount: 3, interval: 2.2,  dmg: 3,   radius: 90,  range: 420, flight: 0.55 },
  // 독극물: 차가 지나간 자리에 뿌림. 닿은 좀비는 duration 초 동안 dps 지속 피해
  poison:     { name: '독극물',     icon: 'P', color: '#b45cff', maxMount: 3, spacing: 50,    radius: 34, life: 5,    dps: 1.2, duration: 3 },
  harpoon:    { name: '작살',       icon: 'H', color: '#8fd8ff', maxMount: 2, interval: 1.3,  dmg: 2,   speed: 1150, range: 520 },   // 맵 끝까지 관통
  // 분사형: 앞으로 길게 뿜는 줄기. width = 시작 폭, spread = 거리당 퍼짐
  flamer:     { name: '화염방사기', icon: 'F', color: '#ff5a1f', maxMount: 2, tick: 0.12,     dmg: 0.5, range: 330,  width: 14, spread: 0.22, burn: 2,    burnDps: 1 },
  ice:        { name: '아이스건',   icon: 'I', color: '#9ee8ff', maxMount: 2, tick: 0.15,     dmg: 0.4, range: 360,  width: 12, spread: 0.18, freeze: 1.8 },
};
const WEAPON_IDS = Object.keys(WEAPONS);
const MAX_WEAPON_SLOTS = 2;     // 동시에 장착 가능한 무기 수 (가득 차면 새 무기는 안 주워짐)
const WEAPON_DURATION = 30;     // 무기 장착 유지 시간(초). 같은 무기를 또 먹으면 시간 초기화
const weaponMounts = (id, lv) => Math.min(lv, WEAPONS[id].maxMount);                 // 장착 수
const weaponPower = (id, lv) => 1 + Math.max(0, lv - WEAPONS[id].maxMount) * 0.5;    // 파워 배율 (장착 최대 이후 +50%씩)

// 차량 스탯 (레벨업마다 engine/trans/bumper/tire 가 모두 1씩 상승, 상한 없음)
const UPGRADE_IDS = ['engine', 'trans', 'bumper', 'tire'];
function carStats(u) {
  return {
    top: Math.min(820, 520 + 15 * u.engine),               // 엔진: 최고 속도 (+15/레벨, 최대 820)
    hitSlow: Math.max(0.08, 0.16 - 0.003 * u.trans),       // 미션: 좀비 칠 때 감속률 (처치 1회당 16% 감속)
    hitPower: 1 + Math.floor(u.trans / 4),                 // 미션: 1타 피해 (4레벨마다 +1)
    maxHp: 100 + 8 * u.bumper,                             // 범퍼: 최대 내구도 (+8/레벨)
    dmgMul: Math.max(0.6, Math.pow(0.975, u.bumper)),      // 범퍼: 받는 피해 배율 (최소 60%)
    accel: 600 + 25 * u.tire,                              // 타이어: 가속도 (+25/레벨)
  };
}

// 레벨에 따른 차량 외형 변화
const CAR_BASE = { len: 46, wid: 24 };
const CAR_LOOK = {
  scalePerLv: 0.02, maxScale: 1.4,                     // 레벨당 차체 2% 커짐 (최대 1.4배, 충돌 범위도 함께)
  paints: [[1, '#e8a33d'], [5, '#d9483b'], [10, '#3d7be0'], [15, '#34343a'], [20, '#e0b040']],   // [레벨, 도색]
};
const carScaleFor = (lv) => Math.min(CAR_LOOK.maxScale, 1 + (lv - 1) * CAR_LOOK.scalePerLv);
const carPaintFor = (lv) => { let p = CAR_LOOK.paints[0][1]; for (const [l, c] of CAR_LOOK.paints) if (lv >= l) p = c; return p; };

// 차량 조작감
const CAR = {
  brake: 950, reverse: 380, maxReverse: 240, rolling: 140,
  grip: 7.5, handbrakeGrip: 1.1,
  turnRate: 2.9, handbrakeTurn: 1.45,
  crashThreshold: 220, crashDamage: 0.05,
};

// 스핀 드리프트: 드리프트 키를 오래 누를수록 차가 빙글빙글 회전
// delay초 이후부터 build초에 걸쳐 회전 속도가 maxRate(rad/s)까지 증가
// 회전 중인 차체 끝부분 속도도 좀비 타격 판정에 들어감 (꼬리 휘두르기)
const SPIN = { delay: 0.3, build: 1.2, maxRate: 10, grip: 0.45, minSpeed: 30, rolling: 0.2 };

