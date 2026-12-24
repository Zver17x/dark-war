import type { WeaponId } from '../types';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  description: string;
  damage: number;
  fireRate: number; // shots per second
  projectileSpeed: number;
  projectileCount: number;
  spreadDeg: number;
  pierce: number;
  maxAmmo: number;
  reloadTime: number; // seconds
  specialName: string;
  specialDescription: string;
  specialCooldown: number; // seconds
  color: number;
  accent: number;
  stats: { power: number; rate: number; range: number; control: number };
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  standard: {
    id: 'standard',
    name: 'ปืนบลาสเตอร์ MK-1',
    description: 'อาวุธประจำตัวที่สมดุล สร้างความเสียหายมั่นคง รีโหลดเร็ว ใช้พลังงานสม่ำเสมอ',
    damage: 14,
    fireRate: 5.5,
    projectileSpeed: 760,
    projectileCount: 1,
    spreadDeg: 0,
    pierce: 0,
    maxAmmo: 24,
    reloadTime: 1.15,
    specialName: 'กระสุนชาร์จทะลุ',
    specialDescription: 'ยิงกระสุนความเร็วสูงที่ทะลุศัตรูเป็นแนวตรงได้หลายตัว',
    specialCooldown: 9,
    color: 0xe6b455,
    accent: 0xfff0b8,
    stats: { power: 3, rate: 3, range: 3, control: 5 },
  },
  spread: {
    id: 'spread',
    name: 'ปืนกระจาย Scatter-3',
    description: 'ยิงลูกพลังงาน 3 นัดเป็นรูปพัด รุนแรงมากในระยะใกล้ถึงกลาง',
    damage: 8,
    fireRate: 2.9,
    projectileSpeed: 620,
    projectileCount: 3,
    spreadDeg: 13,
    pierce: 0,
    maxAmmo: 18,
    reloadTime: 1.45,
    specialName: 'สลักระเบิดกระจาย',
    specialDescription: 'ปล่อยลูกกระสุน 7 นัดกระจายกว้าง ทำให้เป้าหมายสะดุดชั่วคราว',
    specialCooldown: 10,
    color: 0xe58b45,
    accent: 0xffd28a,
    stats: { power: 4, rate: 2, range: 2, control: 2 },
  },
  cannon: {
    id: 'cannon',
    name: 'ปืนใหญ่พลังงาน Havoc',
    description: 'เครื่องยิงพลาสมาหนัก ยิงช้าแต่รุนแรง ทะลุเป้าหมายได้ 1 ตัว',
    damage: 34,
    fireRate: 1.5,
    projectileSpeed: 540,
    projectileCount: 1,
    spreadDeg: 0,
    pierce: 1,
    maxAmmo: 8,
    reloadTime: 1.8,
    specialName: 'ลูกพลังทำลาย',
    specialDescription: 'ยิงลูกพลังงานขนาดใหญ่ระเบิดเป็นรัศมีและทะลุได้ 2 ตัว',
    specialCooldown: 12,
    color: 0xd94b3d,
    accent: 0xff9c68,
    stats: { power: 5, rate: 1, range: 4, control: 3 },
  },
  rapid: {
    id: 'rapid',
    name: 'ปืนยิงเร็ว Viper',
    description: 'เครื่องยิงพัลส์อัตราเร็วสูง ออกแบบเพื่อกดดันหมู่ศัตรูที่รุกคืบ',
    damage: 7,
    fireRate: 11,
    projectileSpeed: 820,
    projectileCount: 1,
    spreadDeg: 3.5,
    pierce: 0,
    maxAmmo: 42,
    reloadTime: 1.3,
    specialName: 'กระตุ้นระบบยิง',
    specialDescription: 'เติมกระสุนเต็มทันทีและเพิ่มอัตราการยิง 4 วินาที',
    specialCooldown: 14,
    color: 0x72c7b8,
    accent: 0xc7fff0,
    stats: { power: 2, rate: 5, range: 3, control: 3 },
  },
  precision: {
    id: 'precision',
    name: 'ปืนแม่นยำ Longshot',
    description: 'เครื่องยิงรางลำแสงกระจายแทบเป็นศูนย์ ระยะยิงไกลกว่าปกติ',
    damage: 26,
    fireRate: 2.4,
    projectileSpeed: 1180,
    projectileCount: 1,
    spreadDeg: 0,
    pierce: 1,
    maxAmmo: 12,
    reloadTime: 1.5,
    specialName: 'ลำแสงรางเจาะเป้า',
    specialDescription: 'ยิงลำแสงความเสียหายสูงทันที ทะลุเป้าหมายได้สูงสุด 4 ตัว',
    specialCooldown: 11,
    color: 0xa5c878,
    accent: 0xeaffd1,
    stats: { power: 4, rate: 2, range: 5, control: 5 },
  },
};

export const WEAPON_ORDER: WeaponId[] = ['standard', 'spread', 'cannon', 'rapid', 'precision'];
