import type { DifficultyDef } from '../data/difficulties';

export class ScoreSystem {
  score = 0;
  private scoredEntities = new Set<string>();
  private diff: DifficultyDef;

  constructor(difficulty: DifficultyDef) {
    this.diff = difficulty;
  }

  private award(base: number, id?: string): number {
    if (id) {
      if (this.scoredEntities.has(id)) return 0;
      this.scoredEntities.add(id);
    }
    const points = Math.round(base * this.diff.scoreMultiplier);
    this.score += points;
    return points;
  }

  enemyKill(baseScore: number, enemyId: number): number {
    return this.award(baseScore, `enemy_${enemyId}`);
  }

  objective(points = 250, id?: string): number {
    return this.award(points, id ? `obj_${id}` : undefined);
  }

  pickup(type: 'medkit' | 'energy' | 'score', id: string): number {
    return this.award(type === 'score' ? 180 : 70, `pickup_${id}`);
  }

  finalBonuses(params: {
    timeUsed: number;
    parTime: number;
    hpRatio: number;
    lives: number;
  }): { time: number; condition: number; lives: number; total: number } {
    const time = params.timeUsed <= params.parTime ? Math.round((params.parTime - params.timeUsed) * 6 * this.diff.scoreMultiplier) : 0;
    const condition = Math.round(params.hpRatio * 500 * this.diff.scoreMultiplier);
    const lives = Math.round(params.lives * 250 * this.diff.scoreMultiplier);
    const total = time + condition + lives;
    this.score += total;
    return { time, condition, lives, total };
  }

  reset(): void {
    this.score = 0;
    this.scoredEntities.clear();
  }
}
