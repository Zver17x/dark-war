import type { DifficultyId } from '../types';

export interface DifficultyDef {
  id: DifficultyId;
  name: string;
  description: string;
  enemyDamage: number;
  enemyHp: number;
  enemyFireRate: number; // multiplier (>1 = faster)
  detectionRange: number; // multiplier
  reactionTime: number; // seconds, AI decision delay
  bossHp: number;
  bossFireRate: number;
  scoreMultiplier: number;
  starBonus: number; // additive points to star thresholds
}

export const DIFFICULTIES: Record<DifficultyId, DifficultyDef> = {
  easy: {
    id: 'easy',
    name: 'มือใหม่',
    description: 'ศัตรูสร้างความเสียหายน้อย ตอบสนองช้า และรูปแบบบอสผ่อนปรน เหมาะสำหรับฝึกควบคุม',
    enemyDamage: 0.65,
    enemyHp: 0.8,
    enemyFireRate: 0.72,
    detectionRange: 0.85,
    reactionTime: 0.65,
    bossHp: 0.8,
    bossFireRate: 0.72,
    scoreMultiplier: 0.85,
    starBonus: -150,
  },
  normal: {
    id: 'normal',
    name: 'ผ่านศึก',
    description: 'จังหวะการรบสมดุล AI ตอบสนองยุติธรรม เป็นระดับที่ออกแบบให้เล่นแคมเปญปกติ',
    enemyDamage: 1,
    enemyHp: 1,
    enemyFireRate: 1,
    detectionRange: 1,
    reactionTime: 0.38,
    bossHp: 1,
    bossFireRate: 1,
    scoreMultiplier: 1,
    starBonus: 0,
  },
  hard: {
    id: 'hard',
    name: 'ไฟดับ',
    description: 'หมู่ศัตรูแข็งแกร่งขึ้น ตรวจจับไวขึ้น และบอสใช้เฟสก้าวร้าว สำหรับผู้เล่นชำนาญ',
    enemyDamage: 1.45,
    enemyHp: 1.28,
    enemyFireRate: 1.32,
    detectionRange: 1.2,
    reactionTime: 0.18,
    bossHp: 1.3,
    bossFireRate: 1.35,
    scoreMultiplier: 1.35,
    starBonus: 220,
  },
};

export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'hard'];
