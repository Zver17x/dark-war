import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SCENE_KEYS } from '../config/constants';

export class MenuBackdropScene extends Phaser.Scene {
  private embers: Phaser.GameObjects.Rectangle[] = [];

  constructor() {
    super(SCENE_KEYS.BACKDROP);
  }

  create(): void {
    const g = this.add.graphics();
    g.fillGradientStyle(0x0b120e, 0x0b120e, 0x1a241c, 0x111813, 1);
    g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    // Silhouetted ruined skyline
    const g2 = this.add.graphics();
    g2.fillStyle(0x0d1410, 1);
    let x = 0;
    let seed = 1337;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    while (x < GAME_WIDTH) {
      const w = 28 + Math.floor(rnd() * 62);
      const h = 90 + Math.floor(rnd() * 190);
      g2.fillRect(x, GAME_HEIGHT - h, w, h);
      if (rnd() > 0.5) g2.fillRect(x + Math.floor(w * 0.3), GAME_HEIGHT - h - 18, 4, 18);
      x += w + 4;
    }
    g2.fillStyle(0x070a08, 1);
    g2.fillRect(0, GAME_HEIGHT - 70, GAME_WIDTH, 70);

    for (let i = 0; i < 36; i++) {
      const e = this.add.rectangle(
        Phaser.Math.Between(0, GAME_WIDTH),
        Phaser.Math.Between(100, GAME_HEIGHT),
        2,
        2,
        i % 3 === 0 ? 0xe59b3c : 0x6c8a5c,
        0.55,
      );
      this.embers.push(e);
    }
  }

  update(_time: number, delta: number): void {
    const dt = delta / 1000;
    for (const e of this.embers) {
      e.y -= dt * Phaser.Math.Between(8, 26);
      e.x += Math.sin(e.y * 0.02) * dt * 12;
      if (e.y < 40) {
        e.y = GAME_HEIGHT + 4;
        e.x = Phaser.Math.Between(0, GAME_WIDTH);
      }
    }
  }
}
