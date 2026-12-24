import { LIVES_PER_STAGE } from '../config/constants';

export class LifeSystem {
  lives: number;
  livesUsed = 0;

  constructor(lives = LIVES_PER_STAGE) {
    this.lives = lives;
  }

  loseLife(): 'respawn' | 'gameOver' {
    this.lives = Math.max(0, this.lives - 1);
    this.livesUsed++;
    return this.lives > 0 ? 'respawn' : 'gameOver';
  }

  reset(): void {
    this.lives = LIVES_PER_STAGE;
    this.livesUsed = 0;
  }
}
