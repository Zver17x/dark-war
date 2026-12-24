import Phaser from 'phaser';

interface Particle {
  obj: Phaser.GameObjects.Rectangle;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  gravity: number;
  active: boolean;
}

export class EffectsManager {
  private scene: Phaser.Scene;
  private pool: Particle[] = [];
  private quality: 'low' | 'medium' | 'high';

  constructor(scene: Phaser.Scene, quality: 'low' | 'medium' | 'high') {
    this.scene = scene;
    this.quality = quality;
  }

  setQuality(q: 'low' | 'medium' | 'high'): void {
    this.quality = q;
  }

  private getParticle(): Particle {
    for (const p of this.pool) if (!p.active) return p;
    const obj = this.scene.add.rectangle(0, 0, 2, 2, 0xffffff, 1);
    obj.setDepth(35);
    obj.setVisible(false);
    const p: Particle = { obj, vx: 0, vy: 0, life: 0, maxLife: 1, gravity: 0, active: false };
    this.pool.push(p);
    return p;
  }

  private emit(x: number, y: number, color: number, vx: number, vy: number, life: number, size: number, gravity = 0): void {
    const p = this.getParticle();
    p.active = true;
    p.life = life;
    p.maxLife = life;
    p.vx = vx;
    p.vy = vy;
    p.gravity = gravity;
    p.obj.setPosition(x, y);
    p.obj.setSize(size, size);
    p.obj.setFillStyle(color, 1);
    p.obj.setAlpha(1);
    p.obj.setVisible(true);
  }

  burst(x: number, y: number, color: number, count = 6, speed = 130): void {
    const n = this.quality === 'low' ? Math.ceil(count * 0.4) : this.quality === 'medium' ? Math.ceil(count * 0.7) : count;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.75);
      this.emit(x, y, color, Math.cos(a) * v, Math.sin(a) * v, 0.18 + Math.random() * 0.24, 2 + Math.floor(Math.random() * 2), 260);
    }
  }

  impact(x: number, y: number, color: number): void {
    this.burst(x, y, color, 5, 115);
  }

  explosion(x: number, y: number, radius: number): void {
    const count = this.quality === 'low' ? 8 : this.quality === 'medium' ? 14 : 22;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * radius * 0.6;
      const v = (radius / 0.35) * (0.3 + Math.random() * 0.6);
      this.emit(
        x + Math.cos(a) * d * 0.3,
        y + Math.sin(a) * d * 0.3,
        i % 3 === 0 ? 0xffd28a : i % 3 === 1 ? 0xe58b45 : 0x6b6e62,
        Math.cos(a) * v,
        Math.sin(a) * v - 40,
        0.25 + Math.random() * 0.35,
        2 + Math.floor(Math.random() * 4),
        180,
      );
    }
    const ring = this.scene.add.circle(x, y, 4, 0xffb26b, 0);
    ring.setStrokeStyle(2, 0xffb26b, 0.9);
    ring.setDepth(34);
    this.scene.tweens.add({
      targets: ring,
      scale: radius / 4,
      alpha: 0,
      duration: 260,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  dust(x: number, y: number, dir = 0): void {
    const count = this.quality === 'low' ? 2 : 5;
    for (let i = 0; i < count; i++) {
      this.emit(x + Phaser.Math.Between(-4, 4), y, 0x8a9385, -dir * (20 + Math.random() * 50) + (Math.random() - 0.5) * 40, -10 - Math.random() * 35, 0.25 + Math.random() * 0.2, 2, 90);
    }
  }

  smoke(x: number, y: number): void {
    if (this.quality === 'low') return;
    this.emit(x, y, 0x7b8479, (Math.random() - 0.5) * 16, -24 - Math.random() * 18, 0.55 + Math.random() * 0.3, 3 + Math.floor(Math.random() * 3), -10);
  }

  beam(x1: number, y1: number, x2: number, y2: number, color: number): void {
    const g = this.scene.add.graphics();
    g.setDepth(34);
    g.lineStyle(6, color, 0.45);
    g.lineBetween(x1, y1, x2, y2);
    g.lineStyle(2, 0xffffff, 0.95);
    g.lineBetween(x1, y1, x2, y2);
    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      duration: 180,
      onComplete: () => g.destroy(),
    });
  }

  update(dt: number): void {
    for (const p of this.pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.obj.setVisible(false);
        continue;
      }
      p.vy += p.gravity * dt;
      p.obj.x += p.vx * dt;
      p.obj.y += p.vy * dt;
      p.obj.setAlpha(Math.min(1, p.life / p.maxLife));
    }
  }

  clear(): void {
    for (const p of this.pool) p.obj.destroy();
    this.pool.length = 0;
  }
}
