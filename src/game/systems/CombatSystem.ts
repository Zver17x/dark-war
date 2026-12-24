import Phaser from 'phaser';
import type { Enemy } from '../entities/Enemy';
import type { Player } from '../entities/Player';
import type { EffectsManager } from '../managers/EffectsManager';
import type { AudioManager } from '../managers/AudioManager';

interface ShotInfo {
  damage: number;
  pierce: number;
  isEnemy: boolean;
  splashRadius?: number;
  hitIds: number[];
  life: number;
}

export type SolidGroup = Phaser.Physics.Arcade.StaticGroup | Phaser.Physics.Arcade.Group;

export interface CombatTargets {
  enemies: Phaser.Physics.Arcade.Group;
  targets: Phaser.Physics.Arcade.Group;
  solidGroups: SolidGroup[];
}

export interface CombatCallbacks {
  onEnemyHit: (enemy: Enemy, damage: number, x: number, y: number, blocked: boolean) => void;
  onPlayerHit: (damage: number, x: number, y: number) => boolean;
  onTargetHit: (target: Phaser.GameObjects.GameObject, damage: number, x: number, y: number) => void;
}

export class CombatSystem {
  readonly playerShots: Phaser.Physics.Arcade.Group;
  readonly enemyShots: Phaser.Physics.Arcade.Group;
  private scene: Phaser.Scene;
  private effects: EffectsManager;
  private audio: AudioManager;
  private callbacks: CombatCallbacks;
  private getEnemies: () => Enemy[];
  private player: Player | null = null;
  private solidGroups: SolidGroup[] = [];
  private colliders: Phaser.Physics.Arcade.Collider[] = [];

  constructor(
    scene: Phaser.Scene,
    effects: EffectsManager,
    audio: AudioManager,
    callbacks: CombatCallbacks,
    getEnemies: () => Enemy[],
  ) {
    this.scene = scene;
    this.effects = effects;
    this.audio = audio;
    this.callbacks = callbacks;
    this.getEnemies = getEnemies;
    this.playerShots = scene.physics.add.group({ classType: Phaser.Physics.Arcade.Image, runChildUpdate: false });
    this.enemyShots = scene.physics.add.group({ classType: Phaser.Physics.Arcade.Image, runChildUpdate: false });
  }

  attachCollisions(player: Player, world: CombatTargets): void {
    this.player = player;
    this.solidGroups = world.solidGroups;
    for (const solids of world.solidGroups) {
      this.colliders.push(this.scene.physics.add.collider(this.playerShots, solids, (a) => this.destroyShot(this.asShot(a), true)));
      this.colliders.push(this.scene.physics.add.collider(this.enemyShots, solids, (a) => this.destroyShot(this.asShot(a), true)));
    }
    this.colliders.push(this.scene.physics.add.overlap(this.playerShots, world.targets, (a, b) => {
      const shot = this.asShot(a);
      const target = b as Phaser.GameObjects.GameObject;
      const info = this.getInfo(shot);
      if (!info) return;
      this.callbacks.onTargetHit(target, info.damage, shot.x, shot.y);
      this.effects.impact(shot.x, shot.y, 0xffc078);
      this.destroyShot(shot, false);
    }));
    this.colliders.push(this.scene.physics.add.overlap(this.enemyShots, player.sprite, (a) => {
      const shot = this.asShot(a);
      const info = this.getInfo(shot);
      if (!info) return;
      const applied = this.callbacks.onPlayerHit(info.damage, shot.x, shot.y);
      if (applied) {
        this.effects.impact(shot.x, shot.y, 0xd94b3d);
        this.destroyShot(shot, false);
      }
    }));
  }

  attachEnemyOverlap(enemies: Phaser.Physics.Arcade.Group): void {
    this.colliders.push(this.scene.physics.add.overlap(this.playerShots, enemies, (a, b) => {
      const shot = this.asShot(a);
      const info = this.getInfo(shot);
      const enemy = (b as Phaser.Physics.Arcade.Sprite).getData('enemy') as Enemy | undefined;
      if (!info || !enemy || enemy.isDead || info.hitIds.includes(enemy.id)) return;
      this.processEnemyHit(shot, info, enemy);
    }));
  }

  private processEnemyHit(shot: Phaser.Physics.Arcade.Image, info: ShotInfo, enemy: Enemy): void {
    if (enemy.isDead || info.hitIds.includes(enemy.id)) return;
    info.hitIds.push(enemy.id);
    this.callbacks.onEnemyHit(enemy, info.damage, shot.x, shot.y, false);
    this.effects.impact(shot.x, shot.y, enemy.shieldTimer > 0 ? 0x72c7b8 : 0xffd28a);
    if (info.splashRadius) {
      this.applySplash(shot.x, shot.y, info.splashRadius, info.damage * 0.6, enemy.id);
      this.effects.explosion(shot.x, shot.y, info.splashRadius);
      this.audio.play('explosion');
    }
    if (info.pierce > 0) {
      info.pierce--;
    } else {
      this.destroyShot(shot, false);
    }
  }

  private asShot(obj: unknown): Phaser.Physics.Arcade.Image {
    return obj as Phaser.Physics.Arcade.Image;
  }

  spawnPlayerShot(params: {
    x: number; y: number; angle: number; damage: number; speed: number;
    pierce: number; texture: string; scale: number; isSpecial: boolean; splashRadius?: number;
  }): void {
    const shot = this.playerShots.get(params.x, params.y, params.texture) as Phaser.Physics.Arcade.Image | null;
    if (!shot) return;
    // Group.get() reuses inactive entries whose bodies were disabled by disableBody();
    // enableBody() restores body.enable (body.reset() alone does NOT) so velocity is integrated.
    shot.enableBody(true, params.x, params.y, true, true);
    shot.setTexture(params.texture);
    shot.setScale(params.scale);
    shot.setRotation(params.angle);
    shot.setDepth(25);
    shot.setAlpha(1);
    const body = shot.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(false);
    body.setCircle(3, 1, 1);
    body.setVelocity(Math.cos(params.angle) * params.speed, Math.sin(params.angle) * params.speed);
    shot.setData('shot', {
      damage: params.damage,
      pierce: params.pierce,
      isEnemy: false,
      splashRadius: params.splashRadius,
      hitIds: [],
      life: params.isSpecial ? 2.2 : 1.6,
    } satisfies ShotInfo);
  }

  spawnEnemyShot(x: number, y: number, angle: number, speed: number, damage: number, texture: string, scale = 1): void {
    const shot = this.enemyShots.get(x, y, texture) as Phaser.Physics.Arcade.Image | null;
    if (!shot) return;
    shot.enableBody(true, x, y, true, true);
    shot.setTexture(texture);
    shot.setScale(scale);
    shot.setRotation(angle);
    shot.setDepth(24);
    shot.setAlpha(1);
    const body = shot.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(false);
    body.setCircle(3, 1, 1);
    body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    shot.setData('shot', { damage, pierce: 0, isEnemy: true, hitIds: [], life: 2.8 } satisfies ShotInfo);
  }

  railBeam(x: number, y: number, angle: number, damage: number, range: number, solidGroups: SolidGroup[]): void {
    const step = 8;
    let endX = x;
    let endY = y;
    const hitIds = new Set<number>();
    for (let d = 0; d < range; d += step) {
      const px = x + Math.cos(angle) * d;
      const py = y + Math.sin(angle) * d;
      endX = px;
      endY = py;
      for (const enemy of this.getEnemies()) {
        if (enemy.isDead || hitIds.has(enemy.id)) continue;
        if (Math.abs(px - enemy.x) < enemy.def.width * 0.6 && Math.abs(py - enemy.centerY) < enemy.def.height * 0.6) {
          hitIds.add(enemy.id);
          this.callbacks.onEnemyHit(enemy, damage, px, py, false);
          this.effects.impact(px, py, 0xeaffd1);
          if (hitIds.size >= 4) break;
        }
      }
      if (hitIds.size >= 4) break;
      // Stop at solid tiles
      let blocked = false;
      for (const solids of solidGroups) {
        const bodies = solids.getChildren() as Phaser.GameObjects.GameObject[];
        for (const b of bodies) {
          const sb = (b as Phaser.Physics.Arcade.Sprite).body as Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody | null;
          if (!sb) continue;
          if (px >= sb.left && px <= sb.right && py >= sb.top && py <= sb.bottom) {
            blocked = true;
            break;
          }
        }
        if (blocked) break;
      }
      if (blocked) break;
    }
    this.effects.beam(x, y, endX, endY, 0xa5c878);
    this.audio.play('special');
  }

  private sweptStart(shot: Phaser.Physics.Arcade.Image): { x: number; y: number } {
    const body = shot.body as Phaser.Physics.Arcade.Body;
    const px = body.prev.x + body.halfWidth;
    const py = body.prev.y + body.halfHeight;
    if (Math.abs(px) > 2000 || Math.abs(py) > 2000) return { x: shot.x, y: shot.y };
    return { x: px, y: py };
  }

  private hitsSolid(startX: number, startY: number, endX: number, endY: number): boolean {
    const steps = Math.max(1, Math.ceil(Phaser.Math.Distance.Between(startX, startY, endX, endY) / 12));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const px = startX + (endX - startX) * t;
      const py = startY + (endY - startY) * t;
      for (const solids of this.solidGroups) {
        for (const b of solids.getChildren()) {
          const sb = (b as Phaser.Physics.Arcade.Sprite).body as Phaser.Physics.Arcade.Body | Phaser.Physics.Arcade.StaticBody | null;
          if (!sb) continue;
          if (px >= sb.left && px <= sb.right && py >= sb.top && py <= sb.bottom) return true;
        }
      }
    }
    return false;
  }

  update(dt: number): void {
    // Swept segment test catches point-blank and fast-projectile hits that spawn beyond a nearby target
    for (const obj of this.playerShots.getChildren()) {
      const shot = obj as Phaser.Physics.Arcade.Image;
      if (!shot.active) continue;
      const info = this.getInfo(shot);
      if (!info) continue;
      const start = this.sweptStart(shot);
      for (const enemy of this.getEnemies()) {
        if (enemy.isDead || info.hitIds.includes(enemy.id)) continue;
        const r = Math.max(enemy.def.width, enemy.def.height) * 0.55;
        if (this.segmentDistance(enemy.x, enemy.centerY, start.x, start.y, shot.x, shot.y) <= r) {
          this.processEnemyHit(shot, info, enemy);
          if (!shot.active) break;
        }
      }
      if (shot.active && this.hitsSolid(start.x, start.y, shot.x, shot.y)) {
        this.destroyShot(shot, true);
      }
    }
    if (this.player && !this.player.isDead) {
      for (const obj of this.enemyShots.getChildren()) {
        const shot = obj as Phaser.Physics.Arcade.Image;
        if (!shot.active) continue;
        const info = this.getInfo(shot);
        if (!info) continue;
        const start = this.sweptStart(shot);
        if (this.segmentDistance(this.player.x, this.player.y - 16, start.x, start.y, shot.x, shot.y) <= 10) {
          if (this.callbacks.onPlayerHit(info.damage, shot.x, shot.y)) {
            this.effects.impact(shot.x, shot.y, 0xd94b3d);
            this.destroyShot(shot, false);
            continue;
          }
        }
        if (this.hitsSolid(start.x, start.y, shot.x, shot.y)) {
          this.destroyShot(shot, true);
        }
      }
    }
    for (const group of [this.playerShots, this.enemyShots]) {
      for (const obj of group.getChildren()) {
        const shot = obj as Phaser.Physics.Arcade.Image;
        if (!shot.active) continue;
        const info = this.getInfo(shot);
        if (!info) continue;
        info.life -= dt;
        if (info.life <= 0 || shot.x < -60 || shot.x > 4000 || shot.y < -60 || shot.y > 700) {
          this.destroyShot(shot, false);
        }
      }
    }
  }

  private segmentDistance(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
    const vx = bx - ax;
    const vy = by - ay;
    const len2 = vx * vx + vy * vy;
    const t = len2 > 0 ? Phaser.Math.Clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1) : 0;
    return Phaser.Math.Distance.Between(px, py, ax + vx * t, ay + vy * t);
  }

  private applySplash(x: number, y: number, radius: number, damage: number, excludeId: number): void {
    for (const enemy of this.getEnemies()) {
      if (enemy.isDead || enemy.id === excludeId) continue;
      if (Phaser.Math.Distance.Between(x, y, enemy.x, enemy.centerY) <= radius) {
        this.callbacks.onEnemyHit(enemy, damage, enemy.x, enemy.centerY, false);
      }
    }
  }

  private getInfo(shot: Phaser.GameObjects.GameObject): ShotInfo | null {
    return (shot as Phaser.Physics.Arcade.Image).getData('shot') as ShotInfo | null;
  }

  private destroyShot(shot: Phaser.GameObjects.GameObject, showImpact: boolean): void {
    const s = shot as Phaser.Physics.Arcade.Image;
    if (!s.active) return;
    if (showImpact) this.effects.impact(s.x, s.y, 0x9aa79a);
    s.disableBody(true, true);
    s.setData('shot', null);
  }

  clear(): void {
    for (const collider of this.colliders) this.scene.physics.world.removeCollider(collider);
    this.colliders = [];
    // Phaser destroys physics groups on scene shutdown; guard against clearing a stale group.
    if (this.playerShots?.children) this.playerShots.clear(true, true);
    if (this.enemyShots?.children) this.enemyShots.clear(true, true);
  }
}
