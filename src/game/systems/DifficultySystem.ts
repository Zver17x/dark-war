import { DIFFICULTIES, type DifficultyDef } from '../data/difficulties';
import type { DifficultyId } from '../types';

export class DifficultySystem {
  static get(id: DifficultyId): DifficultyDef {
    return DIFFICULTIES[id] ?? DIFFICULTIES.normal;
  }

  static starThresholds(base: [number, number], id: DifficultyId): [number, number] {
    const bonus = DifficultySystem.get(id).starBonus;
    return [Math.max(600, Math.round(base[0] + bonus)), Math.max(1000, Math.round(base[1] + bonus))];
  }

  static calculateStars(score: number, thresholds: [number, number]): number {
    if (score >= thresholds[1]) return 3;
    if (score >= thresholds[0]) return 2;
    return 1;
  }
}
