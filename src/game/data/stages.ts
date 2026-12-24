import type { EnemyKind } from '../types';

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'ground' | 'platform' | 'cover' | 'metal';
}

export interface MovingPlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  axis: 'x' | 'y';
  range: number;
  speed: number;
}

export interface EnemySpawnDef {
  x: number;
  y: number;
  kind: EnemyKind;
  patrolMin?: number;
  patrolMax?: number;
  triggerX?: number; // activate once camera/player passes this X
  boss?: boolean;
}

export interface TargetDef {
  id: string;
  x: number;
  y: number;
  hp: number;
  label: string;
}

export interface PickupDef {
  x: number;
  y: number;
  type: 'medkit' | 'energy' | 'score';
}

export interface StageDef {
  number: number;
  name: string;
  subtitle: string;
  briefing: string;
  outro: string;
  width: number;
  groundY: number;
  spawnX: number;
  exitX: number;
  palette: {
    skyTop: number;
    skyBottom: number;
    far: number;
    mid: number;
    ground: number;
    accent: number;
    glow: number;
  };
  lighting: boolean;
  backgroundStyle: 'ruins' | 'checkpoint' | 'industrial' | 'underground' | 'command';
  platforms: PlatformDef[];
  movingPlatforms: MovingPlatformDef[];
  enemies: EnemySpawnDef[];
  targets: TargetDef[];
  pickups: PickupDef[];
  objectives: { type: 'eliminate' | 'destroy' | 'boss' | 'reach'; label: string; target: number }[];
  starThresholds: [number, number];
  parTime: number;
}

const GROUND_Y = 460;

export const STAGES: StageDef[] = [
  {
    number: 1,
    name: 'ชานเมืองร้าง',
    subtitle: 'เซกเตอร์ 01 // ย่านที่พังทลาย',
    briefing: 'ลาดตระเวนวงแหวนชั้นนอกที่ถูกทิ้งร้าง กวาดล้างหมู่ลาดตระเวนของศัตรู ฝึกควบคุม และไปถึงประตูอพยพ',
    outro: 'วงแหวนชั้นนอกปลอดภัยแล้ว ตรวจพบการเคลื่อนกำลังศัตรูมุ่งสู่ด่านทหาร',
    width: 2700,
    groundY: GROUND_Y,
    spawnX: 90,
    exitX: 2580,
    palette: { skyTop: 0x161d19, skyBottom: 0x31332a, far: 0x222a24, mid: 0x2b332b, ground: 0x3d4338, accent: 0x6c8a5c, glow: 0xe59b3c },
    lighting: false,
    backgroundStyle: 'ruins',
    platforms: [
      { x: 0, y: GROUND_Y, w: 2700, h: 80, kind: 'ground' },
      { x: 430, y: 370, w: 120, h: 16, kind: 'platform' },
      { x: 780, y: 370, w: 135, h: 16, kind: 'platform' },
      { x: 1080, y: 415, w: 68, h: 45, kind: 'cover' },
      { x: 1240, y: 290, w: 130, h: 16, kind: 'platform' },
      { x: 1520, y: 410, w: 70, h: 50, kind: 'cover' },
      { x: 1720, y: 370, w: 140, h: 16, kind: 'platform' },
      { x: 2040, y: 415, w: 70, h: 45, kind: 'cover' },
      { x: 2220, y: 310, w: 150, h: 16, kind: 'platform' },
    ],
    movingPlatforms: [],
    enemies: [
      { x: 560, y: 420, kind: 'basic', patrolMin: 430, patrolMax: 740 },
      { x: 850, y: 330, kind: 'basic', patrolMin: 790, patrolMax: 900 },
      { x: 1020, y: 420, kind: 'basic', patrolMin: 900, patrolMax: 1180 },
      { x: 1300, y: 250, kind: 'basic', patrolMin: 1250, patrolMax: 1360 },
      { x: 1450, y: 420, kind: 'fast', patrolMin: 1320, patrolMax: 1620 },
      { x: 1780, y: 330, kind: 'basic', patrolMin: 1730, patrolMax: 1840 },
      { x: 1930, y: 420, kind: 'basic', patrolMin: 1820, patrolMax: 2080 },
      { x: 2160, y: 420, kind: 'fast', patrolMin: 2080, patrolMax: 2360 },
      { x: 2320, y: 270, kind: 'basic', patrolMin: 2230, patrolMax: 2350 },
      { x: 2460, y: 420, kind: 'basic', patrolMin: 2380, patrolMax: 2540 },
    ],
    targets: [],
    pickups: [
      { x: 480, y: 340, type: 'energy' },
      { x: 1300, y: 260, type: 'medkit' },
      { x: 1800, y: 340, type: 'score' },
      { x: 2280, y: 280, type: 'energy' },
    ],
    objectives: [
      { type: 'eliminate', label: 'กำจัดศัตรู', target: 8 },
      { type: 'reach', label: 'ไปถึงประตูอพยพ', target: 1 },
    ],
    starThresholds: [1200, 1900],
    parTime: 110,
  },
  {
    number: 2,
    name: 'ด่านตรวจทหาร',
    subtitle: 'เซกเตอร์ 02 // ประตูแนวรอบ',
    briefing: 'เจาะทะลุด่านตรวจที่เสริมกำลัง ปิดการทำงานถ่ายทอดสัญญาณทั้ง 2 จุด และพิชิตผู้คุมเหล็กที่เฝ้าประตู',
    outro: 'ยึดด่านตรวจได้แล้ว เส้นทางส่งกำลังบำรุงอุตสาหกรรมนำลึกเข้าไปในเขตโรงงาน',
    width: 3100,
    groundY: GROUND_Y,
    spawnX: 90,
    exitX: 2980,
    palette: { skyTop: 0x121a17, skyBottom: 0x2b3027, far: 0x1d2720, mid: 0x2b352b, ground: 0x42463a, accent: 0x8a9a5b, glow: 0xe07b39 },
    lighting: false,
    backgroundStyle: 'checkpoint',
    platforms: [
      { x: 0, y: GROUND_Y, w: 3100, h: 80, kind: 'ground' },
      { x: 340, y: 410, w: 70, h: 50, kind: 'cover' },
      { x: 520, y: 360, w: 140, h: 16, kind: 'metal' },
      { x: 760, y: 415, w: 76, h: 45, kind: 'cover' },
      { x: 980, y: 290, w: 150, h: 16, kind: 'metal' },
      { x: 1220, y: 400, w: 80, h: 60, kind: 'cover' },
      { x: 1460, y: 370, w: 160, h: 16, kind: 'metal' },
      { x: 1740, y: 415, w: 74, h: 45, kind: 'cover' },
      { x: 1940, y: 285, w: 160, h: 16, kind: 'metal' },
      { x: 2180, y: 410, w: 80, h: 50, kind: 'cover' },
      { x: 2380, y: 360, w: 140, h: 16, kind: 'metal' },
    ],
    movingPlatforms: [],
    enemies: [
      { x: 500, y: 420, kind: 'basic', patrolMin: 420, patrolMax: 700 },
      { x: 610, y: 320, kind: 'basic', patrolMin: 530, patrolMax: 650 },
      { x: 920, y: 420, kind: 'fast', patrolMin: 840, patrolMax: 1120 },
      { x: 1050, y: 250, kind: 'basic', patrolMin: 990, patrolMax: 1120 },
      { x: 1300, y: 420, kind: 'heavy', patrolMin: 1200, patrolMax: 1460 },
      { x: 1530, y: 330, kind: 'special', patrolMin: 1470, patrolMax: 1600 },
      { x: 1680, y: 420, kind: 'basic', patrolMin: 1580, patrolMax: 1850 },
      { x: 2000, y: 245, kind: 'basic', patrolMin: 1950, patrolMax: 2090 },
      { x: 2100, y: 420, kind: 'fast', patrolMin: 2000, patrolMax: 2260 },
      { x: 2280, y: 420, kind: 'heavy', patrolMin: 2200, patrolMax: 2440 },
      { x: 2440, y: 320, kind: 'special', patrolMin: 2390, patrolMax: 2500 },
      { x: 2620, y: 400, kind: 'basic', patrolMin: 2520, patrolMax: 2720, triggerX: 2380 },
      { x: 2780, y: 400, kind: 'miniboss_warden', patrolMin: 2560, patrolMax: 2920, triggerX: 2460, boss: true },
    ],
    targets: [
      { id: 'relay_a', x: 890, y: 412, hp: 70, label: 'ถ่ายทอดสัญญาณ A' },
      { id: 'relay_b', x: 1860, y: 412, hp: 70, label: 'ถ่ายทอดสัญญาณ B' },
    ],
    pickups: [
      { x: 590, y: 330, type: 'medkit' },
      { x: 1050, y: 260, type: 'energy' },
      { x: 1520, y: 340, type: 'score' },
      { x: 2000, y: 255, type: 'medkit' },
      { x: 2450, y: 330, type: 'energy' },
    ],
    objectives: [
      { type: 'destroy', label: 'ปิดถ่ายทอดสัญญาณ', target: 2 },
      { type: 'boss', label: 'พิชิตผู้คุมเหล็ก', target: 1 },
    ],
    starThresholds: [2600, 3900],
    parTime: 150,
  },
  {
    number: 3,
    name: 'เขตอุตสาหกรรม',
    subtitle: 'เซกเตอร์ 03 // สายการผลิตเหล็ก',
    briefing: 'ข้ามโรงหล่ออัตโนมัติ แท่นยกเคลื่อนที่และหน่วยหนักคุมพื้นที่ระดับสูง',
    outro: 'ลิฟต์โรงหล่อพาลงสู่ฐานลับใต้ดิน',
    width: 3300,
    groundY: GROUND_Y,
    spawnX: 90,
    exitX: 3180,
    palette: { skyTop: 0x1c1712, skyBottom: 0x3b2d21, far: 0x2a211a, mid: 0x382d23, ground: 0x4a4338, accent: 0xd98b42, glow: 0xe59b3c },
    lighting: false,
    backgroundStyle: 'industrial',
    platforms: [
      { x: 0, y: GROUND_Y, w: 3300, h: 80, kind: 'ground' },
      { x: 360, y: 405, w: 80, h: 55, kind: 'cover' },
      { x: 640, y: 350, w: 150, h: 16, kind: 'metal' },
      { x: 980, y: 415, w: 80, h: 45, kind: 'cover' },
      { x: 1260, y: 290, w: 160, h: 16, kind: 'metal' },
      { x: 1560, y: 410, w: 76, h: 50, kind: 'cover' },
      { x: 1820, y: 355, w: 150, h: 16, kind: 'metal' },
      { x: 2140, y: 415, w: 80, h: 45, kind: 'cover' },
      { x: 2400, y: 285, w: 170, h: 16, kind: 'metal' },
      { x: 2740, y: 405, w: 86, h: 55, kind: 'cover' },
      { x: 2960, y: 350, w: 140, h: 16, kind: 'metal' },
    ],
    movingPlatforms: [
      { x: 820, y: 350, w: 100, h: 14, axis: 'x', range: 120, speed: 55 },
      { x: 1450, y: 330, w: 100, h: 14, axis: 'y', range: 70, speed: 50 },
      { x: 2050, y: 320, w: 105, h: 14, axis: 'x', range: 130, speed: 65 },
      { x: 2640, y: 330, w: 110, h: 14, axis: 'y', range: 80, speed: 60 },
    ],
    enemies: [
      { x: 520, y: 420, kind: 'basic', patrolMin: 440, patrolMax: 680 },
      { x: 720, y: 310, kind: 'special', patrolMin: 650, patrolMax: 780 },
      { x: 900, y: 420, kind: 'fast', patrolMin: 820, patrolMax: 1080 },
      { x: 1100, y: 420, kind: 'heavy', patrolMin: 1020, patrolMax: 1300 },
      { x: 1330, y: 250, kind: 'basic', patrolMin: 1270, patrolMax: 1400 },
      { x: 1520, y: 420, kind: 'fast', patrolMin: 1420, patrolMax: 1700 },
      { x: 1720, y: 420, kind: 'special', patrolMin: 1640, patrolMax: 1900 },
      { x: 1900, y: 315, kind: 'basic', patrolMin: 1830, patrolMax: 1960 },
      { x: 2080, y: 420, kind: 'heavy', patrolMin: 1980, patrolMax: 2240 },
      { x: 2290, y: 420, kind: 'fast', patrolMin: 2200, patrolMax: 2480 },
      { x: 2480, y: 245, kind: 'elite', patrolMin: 2410, patrolMax: 2560 },
      { x: 2660, y: 420, kind: 'heavy', patrolMin: 2560, patrolMax: 2840 },
      { x: 2880, y: 420, kind: 'basic', patrolMin: 2800, patrolMax: 3040 },
      { x: 3040, y: 310, kind: 'special', patrolMin: 2970, patrolMax: 3090 },
    ],
    targets: [],
    pickups: [
      { x: 700, y: 320, type: 'energy' },
      { x: 1340, y: 260, type: 'medkit' },
      { x: 1900, y: 325, type: 'score' },
      { x: 2480, y: 255, type: 'energy' },
      { x: 3010, y: 320, type: 'medkit' },
    ],
    objectives: [
      { type: 'eliminate', label: 'กวาดล้างหมู่โรงหล่อ', target: 12 },
      { type: 'reach', label: 'ไปถึงลิฟต์ขนส่ง', target: 1 },
    ],
    starThresholds: [3400, 4900],
    parTime: 165,
  },
  {
    number: 4,
    name: 'ฐานใต้ดินลับ',
    subtitle: 'เซกเตอร์ 04 // ชั้นใต้ดินฐานลับ',
    briefing: 'แทรกซึมในแสงสลัว ใช้ไฟเลนส์มองหาจอมสังหารร่างเงา ตัดไฟโหนดทั้ง 3 จุด และพิชิตเงาล่าเหยื่อ',
    outro: 'ไฟของฐานดับลงแล้ว หอคำสั่งศัตรูอยู่เบื้องหน้าโดยตรง',
    width: 3300,
    groundY: GROUND_Y,
    spawnX: 90,
    exitX: 3180,
    palette: { skyTop: 0x080c0d, skyBottom: 0x131c1c, far: 0x101718, mid: 0x1a2424, ground: 0x2b3634, accent: 0x4e9c9a, glow: 0x72c7b8 },
    lighting: true,
    backgroundStyle: 'underground',
    platforms: [
      { x: 0, y: GROUND_Y, w: 3300, h: 80, kind: 'metal' },
      { x: 380, y: 370, w: 150, h: 16, kind: 'metal' },
      { x: 650, y: 410, w: 74, h: 50, kind: 'cover' },
      { x: 900, y: 300, w: 160, h: 16, kind: 'metal' },
      { x: 1200, y: 405, w: 80, h: 55, kind: 'cover' },
      { x: 1450, y: 360, w: 160, h: 16, kind: 'metal' },
      { x: 1730, y: 410, w: 74, h: 50, kind: 'cover' },
      { x: 1960, y: 290, w: 160, h: 16, kind: 'metal' },
      { x: 2240, y: 405, w: 80, h: 55, kind: 'cover' },
      { x: 2480, y: 355, w: 150, h: 16, kind: 'metal' },
    ],
    movingPlatforms: [
      { x: 1120, y: 330, w: 100, h: 14, axis: 'y', range: 65, speed: 55 },
      { x: 2120, y: 330, w: 100, h: 14, axis: 'x', range: 110, speed: 60 },
    ],
    enemies: [
      { x: 480, y: 330, kind: 'basic', patrolMin: 390, patrolMax: 520 },
      { x: 760, y: 420, kind: 'special', patrolMin: 700, patrolMax: 960 },
      { x: 980, y: 260, kind: 'elite', patrolMin: 910, patrolMax: 1040 },
      { x: 1180, y: 420, kind: 'fast', patrolMin: 1100, patrolMax: 1360 },
      { x: 1520, y: 320, kind: 'special', patrolMin: 1460, patrolMax: 1590 },
      { x: 1680, y: 420, kind: 'elite', patrolMin: 1580, patrolMax: 1840 },
      { x: 2020, y: 250, kind: 'basic', patrolMin: 1970, patrolMax: 2100 },
      { x: 2160, y: 420, kind: 'heavy', patrolMin: 2050, patrolMax: 2320 },
      { x: 2380, y: 420, kind: 'elite', patrolMin: 2300, patrolMax: 2540 },
      { x: 2540, y: 315, kind: 'special', patrolMin: 2490, patrolMax: 2610 },
      { x: 2740, y: 420, kind: 'fast', patrolMin: 2640, patrolMax: 2900 },
      { x: 2930, y: 404, kind: 'miniboss_stalker', patrolMin: 2680, patrolMax: 3080, triggerX: 2620, boss: true },
    ],
    targets: [
      { id: 'node_a', x: 590, y: 412, hp: 85, label: 'โหนดไฟฟ้า A' },
      { id: 'node_b', x: 1640, y: 412, hp: 85, label: 'โหนดไฟฟ้า B' },
      { id: 'node_c', x: 2360, y: 412, hp: 85, label: 'โหนดไฟฟ้า C' },
    ],
    pickups: [
      { x: 460, y: 340, type: 'medkit' },
      { x: 980, y: 270, type: 'energy' },
      { x: 1520, y: 330, type: 'medkit' },
      { x: 2020, y: 260, type: 'score' },
      { x: 2540, y: 325, type: 'energy' },
    ],
    objectives: [
      { type: 'destroy', label: 'ตัดโหนดไฟฟ้าฐาน', target: 3 },
      { type: 'boss', label: 'พิชิตเงาล่าเหยื่อ', target: 1 },
    ],
    starThresholds: [4200, 5800],
    parTime: 175,
  },
  {
    number: 5,
    name: 'ฐานบัญชาการศัตรู',
    subtitle: 'เซกเตอร์ 05 // หอคำสั่ง',
    briefing: 'การบุกครั้งสุดท้าย ทำลายองครักษ์บัญชาการและเผชิญหน้ากับผู้บัญชาการเวกซ์เพื่อปิดจบสงครามมืด',
    outro: 'ผู้บัญชาการเวกซ์พ่ายแพ้ เครือข่ายสื่อสารเงียบลง สงครามมืดจบลงที่นี่',
    width: 3600,
    groundY: GROUND_Y,
    spawnX: 90,
    exitX: 3480,
    palette: { skyTop: 0x160e10, skyBottom: 0x331d1c, far: 0x251619, mid: 0x352324, ground: 0x443a37, accent: 0xd94b3d, glow: 0xff7a3c },
    lighting: false,
    backgroundStyle: 'command',
    platforms: [
      { x: 0, y: GROUND_Y, w: 3600, h: 80, kind: 'metal' },
      { x: 360, y: 405, w: 80, h: 55, kind: 'cover' },
      { x: 620, y: 350, w: 150, h: 16, kind: 'metal' },
      { x: 960, y: 410, w: 80, h: 50, kind: 'cover' },
      { x: 1220, y: 290, w: 160, h: 16, kind: 'metal' },
      { x: 1500, y: 405, w: 80, h: 55, kind: 'cover' },
      { x: 1760, y: 350, w: 160, h: 16, kind: 'metal' },
      { x: 2080, y: 410, w: 80, h: 50, kind: 'cover' },
      { x: 2340, y: 285, w: 160, h: 16, kind: 'metal' },
      { x: 2620, y: 405, w: 80, h: 55, kind: 'cover' },
    ],
    movingPlatforms: [
      { x: 840, y: 330, w: 100, h: 14, axis: 'x', range: 120, speed: 70 },
      { x: 1920, y: 320, w: 100, h: 14, axis: 'y', range: 70, speed: 65 },
      { x: 2500, y: 330, w: 105, h: 14, axis: 'x', range: 120, speed: 75 },
    ],
    enemies: [
      { x: 500, y: 420, kind: 'basic', patrolMin: 440, patrolMax: 700 },
      { x: 700, y: 310, kind: 'special', patrolMin: 630, patrolMax: 760 },
      { x: 900, y: 420, kind: 'heavy', patrolMin: 840, patrolMax: 1100 },
      { x: 1120, y: 420, kind: 'fast', patrolMin: 1040, patrolMax: 1300 },
      { x: 1290, y: 250, kind: 'elite', patrolMin: 1230, patrolMax: 1360 },
      { x: 1480, y: 420, kind: 'special', patrolMin: 1380, patrolMax: 1640 },
      { x: 1680, y: 420, kind: 'heavy', patrolMin: 1600, patrolMax: 1860 },
      { x: 1830, y: 310, kind: 'basic', patrolMin: 1770, patrolMax: 1900 },
      { x: 2040, y: 420, kind: 'elite', patrolMin: 1940, patrolMax: 2200 },
      { x: 2240, y: 420, kind: 'fast', patrolMin: 2160, patrolMax: 2420 },
      { x: 2410, y: 245, kind: 'special', patrolMin: 2350, patrolMax: 2480 },
      { x: 2600, y: 420, kind: 'heavy', patrolMin: 2500, patrolMax: 2760 },
      { x: 2800, y: 420, kind: 'elite', patrolMin: 2700, patrolMax: 2960 },
      { x: 3000, y: 420, kind: 'basic', patrolMin: 2920, patrolMax: 3120 },
      { x: 3180, y: 400, kind: 'boss_vex', patrolMin: 3020, patrolMax: 3420, triggerX: 2920, boss: true },
    ],
    targets: [],
    pickups: [
      { x: 690, y: 320, type: 'medkit' },
      { x: 1290, y: 260, type: 'energy' },
      { x: 1830, y: 320, type: 'medkit' },
      { x: 2410, y: 255, type: 'energy' },
      { x: 2940, y: 370, type: 'medkit' },
    ],
    objectives: [
      { type: 'eliminate', label: 'ทำลายองครักษ์', target: 12 },
      { type: 'boss', label: 'พิชิตผู้บัญชาการเวกซ์', target: 1 },
    ],
    starThresholds: [5200, 7200],
    parTime: 200,
  },
];
