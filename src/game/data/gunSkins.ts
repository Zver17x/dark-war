import type { SkinPattern, SkinRarity, WeaponId } from '../types';

export interface GunSkinDef {
  id: string;
  name: string;
  collection: string;
  rarity: SkinRarity;
  pattern: SkinPattern;
  base: string;
  accent: string;
  detail: string;
  unlock: { kind: 'default' } | { kind: 'stage'; stage: number } | { kind: 'hard'; stage: number } | { kind: 'stars'; stage: number } | { kind: 'achievement'; achievementId: string };
}

const THEMES: Omit<GunSkinDef, 'id'>[] = [
  { name: 'Tactical Green', collection: 'Military', rarity: 'common', pattern: 'camo', base: '#394b38', accent: '#8b9a62', detail: '#c3b982', unlock: { kind: 'default' } },
  { name: 'Woodland Camo', collection: 'Military', rarity: 'uncommon', pattern: 'camo', base: '#31402d', accent: '#64734a', detail: '#a78e5a', unlock: { kind: 'stage', stage: 1 } },
  { name: 'Desert Camo', collection: 'Military', rarity: 'uncommon', pattern: 'camo', base: '#7c6041', accent: '#c6a66a', detail: '#e2d19a', unlock: { kind: 'stage', stage: 2 } },
  { name: 'Arctic Digital', collection: 'Military', rarity: 'rare', pattern: 'digital', base: '#52636c', accent: '#b8d3d7', detail: '#e6edf0', unlock: { kind: 'stage', stage: 3 } },
  { name: 'Urban Gray', collection: 'Military', rarity: 'uncommon', pattern: 'stripes', base: '#454b50', accent: '#9ba2a2', detail: '#d2b85c', unlock: { kind: 'stage', stage: 4 } },
  { name: 'Crimson Strike', collection: 'Special Ops', rarity: 'rare', pattern: 'stripes', base: '#552c2e', accent: '#d94b3d', detail: '#f3a08a', unlock: { kind: 'stage', stage: 5 } },
  { name: 'Midnight Carbon', collection: 'Special Ops', rarity: 'epic', pattern: 'carbon', base: '#202629', accent: '#737e82', detail: '#b7c5c6', unlock: { kind: 'hard', stage: 2 } },
  { name: 'Blood Moon', collection: 'Special Ops', rarity: 'epic', pattern: 'glow', base: '#361c2b', accent: '#c02654', detail: '#ff6b82', unlock: { kind: 'achievement', achievementId: 'boss_hunter' } },
  { name: 'Neon Pulse', collection: 'Experimental', rarity: 'epic', pattern: 'glow', base: '#193d42', accent: '#27d6d0', detail: '#b2fff6', unlock: { kind: 'stars', stage: 3 } },
  { name: 'Golden Sentinel', collection: 'Premium', rarity: 'legendary', pattern: 'metal', base: '#695126', accent: '#f1c85c', detail: '#fff1b0', unlock: { kind: 'stars', stage: 5 } },
];

export const GUN_SKINS: Record<WeaponId, GunSkinDef[]> = {
  standard: THEMES.map((s, i) => ({ ...s, id: `standard_${i}` })),
  spread: THEMES.map((s, i) => ({ ...s, id: `spread_${i}` })),
  cannon: THEMES.map((s, i) => ({ ...s, id: `cannon_${i}` })),
  rapid: THEMES.map((s, i) => ({ ...s, id: `rapid_${i}` })),
  precision: THEMES.map((s, i) => ({ ...s, id: `precision_${i}` })),
};

export const ALL_GUN_SKINS = Object.values(GUN_SKINS).flat();
export const STARTING_SKINS: Record<WeaponId, string> = {
  standard: 'standard_0', spread: 'spread_0', cannon: 'cannon_0', rapid: 'rapid_0', precision: 'precision_0',
};
export const RARITY_COLORS: Record<SkinRarity, string> = {
  common: '#9aa4a8', uncommon: '#72c783', rare: '#66b8ef', epic: '#bd82ed', legendary: '#f0c45d',
};
export const RARITY_LABELS: Record<SkinRarity, string> = {
  common: 'ทั่วไป', uncommon: 'ไม่ธรรมดา', rare: 'หายาก', epic: 'มหากาพย์', legendary: 'ตำนาน',
};

export function skinForWeapon(id: string, weapon: WeaponId): GunSkinDef | undefined {
  return GUN_SKINS[weapon].find((skin) => skin.id === id);
}

export function gunTextureKey(skinId: string): string { return `gun_skin_${skinId}`; }
export function projectileTextureKey(skinId: string): string { return `proj_skin_${skinId}`; }
