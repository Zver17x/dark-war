import type { AppearanceConfig, EnemyKind, SkinPattern, WeaponId } from '../types';
import type { GunSkinDef } from '../data/gunSkins';
import { ENEMIES } from '../data/enemies';

export type AnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'aim'
  | 'shoot'
  | 'reload'
  | 'dodge'
  | 'hurt'
  | 'death';

export interface CharacterSpec {
  uniform: string;
  accent: string;
  skin: string;
  hair: string;
  helmet: AppearanceConfig['helmet'];
  hairStyle: AppearanceConfig['hairStyle'];
  accessory: AppearanceConfig['accessory'];
  bulk: number; // 0 = slim, 1 = standard, 2 = heavy, 3 = boss
  scaleW: number;
  scaleH: number;
  visor: string;
  trim: string;
  isEnemy: boolean;
}

export const FRAME_COUNTS: Record<AnimState, number> = {
  idle: 2,
  run: 6,
  jump: 1,
  fall: 1,
  aim: 1,
  shoot: 2,
  reload: 3,
  dodge: 1,
  hurt: 1,
  death: 3,
};

export function shade(hex: string, factor: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

export function hexToNum(hex: string): number {
  return parseInt(hex.replace('#', ''), 16);
}

export function numToHex(n: number): string {
  return `#${n.toString(16).padStart(6, '0')}`;
}

export function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

export function playerSpec(appearance: AppearanceConfig): CharacterSpec {
  return {
    uniform: appearance.uniform,
    accent: appearance.accent,
    skin: appearance.skin,
    hair: appearance.hair,
    helmet: appearance.helmet,
    hairStyle: appearance.hairStyle,
    accessory: appearance.accessory,
    bulk: 1,
    scaleW: 26,
    scaleH: 36,
    visor: '#8fd3c6',
    trim: shade(appearance.uniform, 0.62),
    isEnemy: false,
  };
}

export function enemySpec(kind: EnemyKind): CharacterSpec {
  const def = ENEMIES[kind];
  const base = numToHex(def.color);
  const presets: Record<EnemyKind, Partial<CharacterSpec>> = {
    basic: { bulk: 1, uniform: base, accent: '#b6513d', visor: '#e08952', helmet: 'helmet', accessory: 'badge' },
    fast: { bulk: 0, uniform: base, accent: '#e08a4a', visor: '#ffc26b', helmet: 'hood', accessory: 'scarf' },
    heavy: { bulk: 2, uniform: base, accent: '#8c7a52', visor: '#d94b3d', helmet: 'helmet', accessory: 'badge' },
    special: { bulk: 1, uniform: base, accent: '#72d9c7', visor: '#9ef5e6', helmet: 'helmet', accessory: 'visor' },
    elite: { bulk: 1, uniform: base, accent: '#d18ae8', visor: '#f0b4ff', helmet: 'hood', accessory: 'scarf' },
    miniboss_warden: { bulk: 3, uniform: '#6b5b42', accent: '#e09a3c', visor: '#ff7a3c', helmet: 'helmet', accessory: 'badge' },
    miniboss_stalker: { bulk: 2, uniform: '#3f304d', accent: '#c07be0', visor: '#e5b2ff', helmet: 'hood', accessory: 'visor' },
    boss_vex: { bulk: 3, uniform: '#5d2b28', accent: '#e0513b', visor: '#ff9b58', helmet: 'helmet', accessory: 'scarf' },
  };
  const p = presets[kind];
  const dims: Record<EnemyKind, [number, number]> = {
    basic: [22, 34],
    fast: [18, 30],
    heavy: [30, 40],
    special: [24, 36],
    elite: [24, 38],
    miniboss_warden: [54, 62],
    miniboss_stalker: [46, 58],
    boss_vex: [64, 76],
  };
  return {
    uniform: p.uniform ?? base,
    accent: p.accent ?? '#d94b3d',
    skin: '#9a806c',
    hair: '#241e1a',
    helmet: p.helmet ?? 'helmet',
    hairStyle: 'buzz',
    accessory: p.accessory ?? 'none',
    bulk: p.bulk ?? 1,
    scaleW: dims[kind][0],
    scaleH: dims[kind][1],
    visor: p.visor ?? '#e08952',
    trim: shade(p.uniform ?? base, 0.55),
    isEnemy: true,
  };
}

/**
 * Draws one pixel-art character frame facing RIGHT, anchored at bottom-center (cx, bottom).
 * Uses integer blocks only; suitable for both Phaser canvas textures and DOM preview canvases.
 */
export function drawCharacterFrame(
  ctx: CanvasRenderingContext2D,
  spec: CharacterSpec,
  state: AnimState,
  frame: number,
  cx: number,
  bottom: number,
  scale = 1,
): void {
  const W = spec.scaleW;
  const H = spec.scaleH;
  const s = (v: number) => Math.round(v * scale);
  const ox = cx - s(W / 2);
  const oy = bottom - s(H);
  const P = (x: number, y: number, w: number, h: number, c: string) =>
    px(ctx, ox + s(x), oy + s(y), s(w), s(h), c);

  const bulk = spec.bulk;
  const bodyW = bulk === 0 ? 8 : bulk === 1 ? 10 : bulk === 2 ? 13 : 16;
  const bodyX = Math.round((W - bodyW) / 2) - 1;
  const headSize = bulk >= 3 ? 10 : bulk === 2 ? 8 : 7;
  const headX = Math.round((W - headSize) / 2) - 1;
  const headY = bulk >= 3 ? 3 : 2;
  const torsoY = headY + headSize + 1;
  const legY = torsoY + (bulk >= 3 ? 18 : bulk === 2 ? 13 : 11);

  const legCycle = [0, 3, 5, 3, 0, -3];
  const run = state === 'run';
  const leap = state === 'jump';
  const falling = state === 'fall';
  const dodging = state === 'dodge';
  const dead = state === 'death';

  let lean = 0;
  let bob = 0;
  if (run) bob = frame % 2 === 0 ? 0 : -1;
  if (leap) lean = 1;
  if (falling) lean = -1;
  if (dodging) lean = 4;
  if (state === 'shoot') lean = frame === 0 ? -1 : 0;
  if (state === 'reload') bob = frame === 1 ? 1 : 0;
  if (state === 'hurt') lean = -2;
  if (dead) bob = Math.min(3, frame) * 4;

  const dark = shade(spec.uniform, 0.58);
  const light = shade(spec.uniform, 1.22);
  const skinDark = shade(spec.skin, 0.75);

  // Ground shadow (only when not dead/leaping)
  if (!dead && !leap && !falling) {
    px(ctx, ox + s(W / 2 - 9), bottom - s(1), s(18), s(1), 'rgba(0,0,0,0.45)');
  }

  // Legs
  const stride = run ? legCycle[frame % legCycle.length] : 0;
  const legW = bulk >= 3 ? 5 : bulk === 2 ? 4 : 3;
  const lLegX = bodyX + 1;
  const rLegX = bodyX + bodyW - legW - 1;
  const hipY = Math.min(legY, H - 10) + bob;
  const lLegY = hipY + (run ? Math.max(0, stride) : 0);
  const rLegY = hipY + (run ? Math.max(0, -stride) : 0);
  const legH = leap || falling ? 6 : Math.max(5, H - hipY - 3);
  if (!dead) {
    P(lLegX + lean, lLegY, legW, legH, dark);
    P(rLegX + lean, rLegY, legW, legH, spec.uniform);
    P(lLegX + lean + (run ? stride > 0 ? 1 : 0 : 0), H - 3, legW + 1, 3, '#1b1d1a');
    P(rLegX + lean + (run ? stride < 0 ? -1 : 0 : 0), H - 3, legW + 1, 3, '#262824');
    // knee pads
    P(lLegX + lean, hipY + 4, legW, 2, light);
    P(rLegX + lean, hipY + 4, legW, 2, light);
  } else {
    // corpse sprawl
    P(bodyX - 2, H - 7, bodyW + 8, 4, dark);
    P(bodyX - 4, H - 5, 5, 3, '#1b1d1a');
    P(bodyX + bodyW + 2, H - 5, 5, 3, '#1b1d1a');
  }

  // Torso
  const tx = bodyX + lean;
  const ty = torsoY + bob + (dead ? 0 : 0);
  if (!dead) {
    P(tx, ty, bodyW, legY - torsoY + 1, spec.uniform);
    P(tx, ty, bodyW, 2, light);
    P(tx, ty + 3, bodyW, 1, dark);
    // chest rig / vest
    P(tx + 1, ty + 4, bodyW - 2, 5, dark);
    P(tx + 2, ty + 5, 2, 2, spec.accent);
    if (bulk >= 2) {
      P(tx - 2, ty + 1, 3, 6, dark);
      P(tx + bodyW - 1, ty + 1, 3, 6, dark);
      P(tx - 2, ty + 1, 3, 1, spec.accent);
      P(tx + bodyW - 1, ty + 1, 3, 1, spec.accent);
    }
    if (spec.accessory === 'badge' && bodyW >= 9) {
      P(tx + bodyW - 4, ty + 2, 2, 2, spec.accent);
    }
    if (spec.accessory === 'scarf') {
      P(tx, ty - 1, bodyW, 2, spec.accent);
      P(tx - 2 + (run ? -1 : 0), ty, 3, 4 + (run ? 2 : 0), shade(spec.accent, 0.8));
    }
    // Belt
    P(tx, legY - 1 + bob, bodyW, 2, '#292b25');
    P(tx + Math.floor(bodyW / 2) - 1, legY - 1 + bob, 2, 2, spec.accent);
  } else {
    P(tx - 2, H - 10, bodyW + 4, 5, spec.uniform);
    P(tx - 1, H - 9, 3, 2, spec.accent);
  }

  // Head
  const hx = headX + lean;
  const hy = headY + bob;
  if (!dead || frame < 2) {
    if (spec.helmet === 'none') {
      P(hx, hy, headSize, headSize, spec.skin);
      P(hx, hy + headSize - 2, headSize, 1, skinDark);
      drawHair(P, hx, hy, headSize, spec);
    } else if (spec.helmet === 'cap') {
      P(hx, hy, headSize, headSize, spec.skin);
      P(hx - 1, hy, headSize + 2, 3, spec.uniform);
      P(hx + headSize - 2, hy + 2, 5, 2, dark);
      P(hx + 1, hy + 1, 2, 1, spec.accent);
    } else if (spec.helmet === 'hood') {
      P(hx - 1, hy - 1, headSize + 2, headSize + 2, dark);
      P(hx + 1, hy + 2, headSize - 1, headSize - 2, spec.skin);
      P(hx - 1, hy - 1, headSize + 2, 1, spec.accent);
    } else {
      P(hx, hy, headSize, headSize, spec.skin);
      P(hx - 1, hy - 1, headSize + 2, 4, dark);
      P(hx, hy - 2, headSize, 2, spec.uniform);
      P(hx + 1, hy - 1, headSize - 2, 1, spec.accent);
    }
    // Face detail / visor
    P(hx + headSize - 3, hy + 3, 3, 2, spec.accessory === 'visor' ? spec.visor : '#1a1d18');
    if (spec.accessory === 'visor') {
      P(hx + 1, hy + 3, headSize - 1, 2, spec.visor);
      P(hx + 2, hy + 3, 2, 1, '#ffffff');
    }
    if (spec.isEnemy) {
      P(hx + headSize - 3, hy + 3, 3, 2, spec.visor);
    }
  }

  // Arms / weapon-holding arm (driven by animation state)
  const shoulderY = ty + 2;
  if (!dead) {
    if (state === 'shoot' || state === 'aim') {
      const recoil = state === 'shoot' && frame === 0 ? -2 : 0;
      P(tx + bodyW - 2 + recoil, shoulderY, 6, 3, spec.uniform);
      P(tx + bodyW + 2 + recoil, shoulderY + 1, 2, 2, spec.skin);
    } else if (state === 'reload') {
      const ay = shoulderY + (frame === 1 ? 4 : frame === 2 ? 1 : 2);
      P(tx + bodyW - 2, ay, 3, 5, spec.uniform);
      P(tx + bodyW - 2, shoulderY + 1, 3, 3, spec.uniform);
    } else if (run) {
      const armSwing = frame % 2 === 0 ? 2 : -2;
      P(tx + bodyW - 2, shoulderY + armSwing, 4, 6, spec.uniform);
      P(tx - 2, shoulderY - armSwing, 3, 6, dark);
    } else if (dodging) {
      P(tx + bodyW - 3, shoulderY + 2, 7, 3, dark);
    } else if (leap || falling) {
      P(tx + bodyW - 1, shoulderY - 3, 4, 4, spec.uniform);
      P(tx - 2, shoulderY - 2, 3, 4, dark);
    } else {
      P(tx + bodyW - 2, shoulderY + 1, 4, 6, spec.uniform);
      P(tx - 2, shoulderY + 1, 3, 6, dark);
    }
  }

  // Boss-specific silhouette extras
  if (bulk >= 3 && !dead) {
    P(tx + bodyW - 1, shoulderY + 4, 5, 4, shade(spec.accent, 0.7));
    P(tx + bodyW + 2, shoulderY + 5, 2, 2, spec.visor);
    P(tx - 3, ty + 2, 3, 12, dark); // backpack / reactor
    P(tx - 3, ty + 4, 2, 4, spec.visor);
  }
}

function drawHair(
  P: (x: number, y: number, w: number, h: number, c: string) => void,
  hx: number,
  hy: number,
  headSize: number,
  spec: CharacterSpec,
): void {
  if (spec.hairStyle === 'buzz') {
    P(hx, hy, headSize, 2, spec.hair);
    return;
  }
  if (spec.hairStyle === 'spiked') {
    P(hx, hy - 2, headSize, 3, spec.hair);
    P(hx + 1, hy - 4, 2, 2, spec.hair);
    P(hx + 4, hy - 5, 2, 3, spec.hair);
    P(hx + headSize - 2, hy - 3, 2, 2, spec.hair);
    P(hx, hy, 2, 4, spec.hair);
    return;
  }
  P(hx, hy, headSize, 3, spec.hair);
  P(hx, hy + 1, 2, 5, spec.hair);
  P(hx + headSize - 1, hy + 1, 1, 2, shade(spec.hair, 0.8));
}

export function drawWeapon(ctx: CanvasRenderingContext2D, weapon: WeaponId, scale = 1, skin?: Pick<GunSkinDef, 'base' | 'accent' | 'detail' | 'pattern'>): void {
  px(ctx, 0, 0, 0, 0, 'transparent');
  const s = (v: number) => Math.round(v * scale);
  const P = (x: number, y: number, w: number, h: number, c: string) => px(ctx, s(x), s(y), s(w), s(h), c);
  const configs: Record<WeaponId, { body: string; accent: string; len: number; height: number }> = {
    standard: { body: '#3b4340', accent: '#e6b455', len: 18, height: 5 },
    spread: { body: '#4a3a2f', accent: '#e58b45', len: 16, height: 7 },
    cannon: { body: '#3a3330', accent: '#d94b3d', len: 22, height: 9 },
    rapid: { body: '#2e4442', accent: '#72c7b8', len: 20, height: 5 },
    precision: { body: '#39463a', accent: '#a5c878', len: 26, height: 4 },
  };
  const original = configs[weapon];
  const c = skin ? { ...original, body: skin.base, accent: skin.accent } : original;
  const detail = skin?.detail ?? shade(c.accent, 1.35);
  const y = Math.round((12 - c.height) / 2);
  P(1, y + 1, 5, c.height - 1, '#242a27'); // grip stays dark for readability
  P(3, y, c.len - 4, c.height, c.body);
  P(3, y, c.len - 4, 1, shade(c.body, 1.5));
  P(c.len - 4, y + 1, 4, Math.max(2, c.height - 2), c.accent);
  if (weapon === 'cannon') P(6, y - 2, 7, 2, c.accent);
  if (weapon === 'spread') P(6, y + c.height, 5, 2, '#2b2520');
  if (weapon === 'rapid') P(8, y - 1, 8, 1, c.accent);
  if (weapon === 'precision') P(10, y - 2, 6, 1, c.accent);
  P(4, y + c.height - 1, 3, 1, c.accent);

  if (!skin) return;
  // Hand-authored pixel-scale motifs keep collection designs legible at actual gameplay size.
  switch (skin.pattern as SkinPattern) {
    case 'camo':
      P(7, y + 1, 2, 1, detail); P(12, y + 2, 3, 1, detail); P(17, y + 1, 2, 1, detail); break;
    case 'digital':
      P(6, y + 1, 2, 1, detail); P(9, y + 2, 2, 1, detail); P(13, y + 1, 2, 1, detail); P(17, y + 2, 2, 1, detail); break;
    case 'stripes':
      P(7, y, 1, c.height, detail); P(12, y, 1, c.height, detail); P(17, y, 1, c.height, detail); break;
    case 'metal':
      P(7, y, 2, 1, '#fff2be'); P(10, y + c.height - 1, 4, 1, detail); P(c.len - 8, y + 1, 2, Math.max(1, c.height - 2), '#fff2be'); break;
    case 'carbon':
      P(6, y + 1, 2, 1, '#a5afb2'); P(9, y + 2, 2, 1, '#384449'); P(12, y + 1, 2, 1, '#a5afb2'); P(15, y + 2, 2, 1, '#384449'); break;
    case 'glow':
      P(7, y - 1, Math.max(2, c.len - 12), 1, detail); P(9, y + c.height - 1, 5, 1, detail); break;
    case 'hazard':
      P(7, y, 2, 1, '#f4d34f'); P(10, y + 1, 2, 1, '#171a18'); P(13, y, 2, 1, '#f4d34f'); P(16, y + 1, 2, 1, '#171a18'); break;
    case 'event':
      P(7, y + 1, 2, 2, detail); P(11, y, 1, c.height, detail); P(15, y + 1, 2, 2, detail); break;
  }
}
