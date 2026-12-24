import Phaser from 'phaser';
import type { StageDef, PickupDef, TargetDef, MovingPlatformDef } from '../data/stages';
import type { DifficultyId } from '../types';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';

export interface MovingPlatform {
  sprite: Phaser.Physics.Arcade.Image;
  baseX: number;
  baseY: number;
  def: MovingPlatformDef;
  offset: number;
  dir: number;
  prevX: number;
  prevY: number;
}

export interface PickupEntity {
  sprite: Phaser.Physics.Arcade.Image;
  type: PickupDef['type'];
  id: string;
  taken: boolean;
  baseY: number;
  bobPhase: number;
}

export interface TargetEntity {
  sprite: Phaser.Physics.Arcade.Image;
  def: TargetDef;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  bar: Phaser.GameObjects.Rectangle;
}

interface ObjectiveProgress {
  kills: number;
  destroyed: number;
  bosses: number;
  reachedExit: boolean;
}

export class StageSystem {
  readonly stage: StageDef;
  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  readonly movingGroup: Phaser.Physics.Arcade.Group;
  readonly moving: MovingPlatform[] = [];
  readonly pickups: PickupEntity[] = [];
  readonly targets: TargetEntity[] = [];
  readonly exitGate: Phaser.Physics.Arcade.Image;
  readonly farLayer: Phaser.GameObjects.TileSprite;
  readonly midLayer: Phaser.GameObjects.TileSprite;
  readonly enemiesGroup: Phaser.Physics.Arcade.Group;
  private scene: Phaser.Scene;
  private progress: ObjectiveProgress = { kills: 0, destroyed: 0, bosses: 0, reachedExit: false };
  private lightRT: Phaser.GameObjects.RenderTexture | null = null;
  private glowTextureKey = 'light_mask';
  private gateIndicator: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, stage: StageDef, difficulty: DifficultyId) {
    this.scene = scene;
    this.stage = stage;
    void difficulty;
    this.solids = scene.physics.add.staticGroup();
    this.movingGroup = scene.physics.add.group();
    this.enemiesGroup = scene.physics.add.group();

    // Parallax backgrounds
    this.farLayer = scene.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, `bg_far_${stage.number}`)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(-30);
    this.midLayer = scene.add.tileSprite(0, 0, GAME_WIDTH, 270, `bg_mid_${stage.number}`)
      .setOrigin(0, 270 - GAME_HEIGHT)
      .setScrollFactor(0)
      .setDepth(-20);

    // Static platforms (tiled visually via TileSprite over a static physics body)
    for (const p of stage.platforms) {
      const kind = p.kind;
      const tile = scene.add.tileSprite(p.x + p.w / 2, p.y + p.h / 2, p.w, p.h, `tile_${kind}_${stage.number}`);
      tile.setDepth(kind === 'ground' ? -2 : 2);
      const body = scene.add.zone(p.x + p.w / 2, p.y + p.h / 2, p.w, p.h);
      this.solids.add(body);
      (body.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
    }

    for (const m of stage.movingPlatforms) {
      const sprite = scene.physics.add.image(m.x + m.w / 2, m.y + m.h / 2, `tile_platform_${stage.number}`);
      sprite.setDisplaySize(m.w, m.h);
      sprite.setDepth(3);
      const body = sprite.body as Phaser.Physics.Arcade.Body;
      body.setAllowGravity(false);
      body.setImmovable(true);
      this.moving.push({ sprite, baseX: m.x + m.w / 2, baseY: m.y + m.h / 2, def: m, offset: 0, dir: 1, prevX: sprite.x, prevY: sprite.y });
      this.movingGroup.add(sprite);
    }

    // Destructible objective targets
    for (const t of stage.targets) {
      const key = t.id.startsWith('node') ? 'target_node' : 'target_relay';
      const sprite = scene.physics.add.image(t.x + 14, t.y, key);
      sprite.setDepth(8);
      (sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      (sprite.body as Phaser.Physics.Arcade.Body).setImmovable(true);
      sprite.setData('target', true);
      const bar = scene.add.rectangle(sprite.x, sprite.y - 32, 26, 4, 0xe6b455).setDepth(30);
      this.targets.push({ sprite, def: t, hp: t.hp, maxHp: t.hp, destroyed: false, bar });
    }

    // Pickups
    stage.pickups.forEach((p, i) => {
      const sprite = scene.physics.add.image(p.x, p.y, `pickup_${p.type}`);
      sprite.setDepth(9);
      (sprite.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
      sprite.setData('pickup', true);
      this.pickups.push({ sprite, type: p.type, id: `s${stage.number}_p${i}`, taken: false, baseY: p.y, bobPhase: i * 1.7 });
    });

    // Exit gate
    this.exitGate = scene.physics.add.staticImage(stage.exitX, stage.groundY - 36, 'exit_gate');
    this.exitGate.setDepth(7);
    this.gateIndicator = scene.add.rectangle(stage.exitX, stage.groundY - 80, 22, 4, 0xd94b3d).setDepth(30);

    // Lighting for dark stage
    if (stage.lighting) this.setupLighting();
  }

  private setupLighting(): void {
    if (!this.scene.textures.exists(this.glowTextureKey)) {
      const tex = this.scene.textures.createCanvas(this.glowTextureKey, 220, 220);
      if (tex) {
        const ctx = tex.getContext();
        const grad = ctx.createRadialGradient(110, 110, 18, 110, 110, 110);
        grad.addColorStop(0, 'rgba(255,255,255,1)');
        grad.addColorStop(0.55, 'rgba(255,255,255,0.85)');
        grad.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 220, 220);
        tex.refresh();
      }
    }
    this.lightRT = this.scene.add.renderTexture(0, 0, GAME_WIDTH, GAME_HEIGHT)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(40)
      .setBlendMode(Phaser.BlendModes.NORMAL);
  }

  updateLighting(playerX: number, playerY: number, aimAngle: number, camera: Phaser.Cameras.Scene2D.Camera): void {
    if (!this.lightRT) return;
    this.lightRT.clear();
    this.lightRT.fill(0x050809, 0.9);
    const sx = playerX - camera.scrollX;
    const sy = playerY - 18 - camera.scrollY;
    this.lightRT.erase(this.glowTextureKey, sx - 110, sy - 110);
    const beamX = sx + Math.cos(aimAngle) * 72 - 55;
    const beamY = sy + Math.sin(aimAngle) * 72 - 55;
    this.lightRT.erase(this.glowTextureKey, beamX, beamY);
    // Glowing lamps placed along the level
    for (let x = 460; x < this.stage.width; x += 720) {
      const lx = x - camera.scrollX;
      if (lx > -120 && lx < GAME_WIDTH + 120) {
        this.lightRT.erase(this.glowTextureKey, lx - 55, 90);
      }
    }
  }

  update(
    dt: number,
    playerX: number,
    camera: Phaser.Cameras.Scene2D.Camera,
    rider?: { body: Phaser.Physics.Arcade.Body; sprite: Phaser.Physics.Arcade.Sprite },
  ): void {
    this.farLayer.tilePositionX = camera.scrollX * 0.15;
    this.midLayer.tilePositionX = camera.scrollX * 0.4;

    for (const m of this.moving) {
      m.prevX = m.sprite.x;
      m.prevY = m.sprite.y;
      m.offset += m.dir * m.def.speed * dt;
      if (m.offset > m.def.range) { m.offset = m.def.range; m.dir = -1; }
      if (m.offset < 0) { m.offset = 0; m.dir = 1; }
      const nx = m.baseX + (m.def.axis === 'x' ? m.offset : 0);
      const ny = m.baseY + (m.def.axis === 'y' ? m.offset : 0);
      const dx = nx - m.prevX;
      const dy = ny - m.prevY;
      const body = m.sprite.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(dx / Math.max(dt, 0.001), dy / Math.max(dt, 0.001));
      m.sprite.setPosition(nx, ny);
      body.position.set(nx - body.halfWidth, ny - body.halfHeight);
      // Arcade immovable platforms do not carry riders: shift the standing player by the platform delta.
      if (rider && (dx !== 0 || dy !== 0)) {
        const rb = rider.body;
        const top = ny - m.def.h / 2;
        const left = nx - m.def.w / 2;
        const right = nx + m.def.w / 2;
        const overlapsX = rb.right > left + 2 && rb.left < right - 2;
        if ((rb.blocked.down || rb.touching.down) && overlapsX && Math.abs(rider.sprite.y - top) <= 8) {
          rider.sprite.x += dx;
          rider.sprite.y += dy;
          rb.position.x += dx;
          rb.position.y += dy;
          rb.prev.x += dx;
          rb.prev.y += dy;
        }
      }
    }

    // Deterministic bob around each pickup's authored position; never accumulate positional drift.
    const t = this.scene.time.now * 0.003;
    for (const p of this.pickups) {
      if (p.taken) continue;
      p.sprite.setY(p.baseY + Math.sin(t + p.bobPhase) * 5);
    }

    // Exit gate indicator
    const ready = this.objectivesReady;
    this.gateIndicator.setFillStyle(ready ? 0xa5c878 : 0xd94b3d);
    if (ready && Math.abs(playerX - this.stage.exitX) < 40) {
      this.progress.reachedExit = true;
    }
  }

  addKill(): void {
    this.progress.kills++;
  }

  addBossDefeat(): void {
    this.progress.bosses++;
  }

  damageTarget(target: TargetEntity, damage: number): boolean {
    if (target.destroyed) return false;
    target.hp = Math.max(0, target.hp - damage);
    target.bar.setSize(26 * (target.hp / target.maxHp), 4);
    if (target.hp <= 0) {
      target.destroyed = true;
      target.sprite.setVisible(false);
      target.sprite.disableBody(true, true);
      target.bar.setVisible(false);
      this.progress.destroyed++;
      return true;
    }
    return false;
  }

  takePickup(p: PickupEntity): boolean {
    if (p.taken) return false;
    p.taken = true;
    p.sprite.disableBody(true, true);
    p.sprite.setVisible(false);
    return true;
  }

  get objectivesReady(): boolean {
    return this.stage.objectives
      .filter((o) => o.type !== 'reach')
      .every((o) => {
        if (o.type === 'eliminate') return this.progress.kills >= o.target;
        if (o.type === 'destroy') return this.progress.destroyed >= o.target;
        if (o.type === 'boss') return this.progress.bosses >= o.target;
        return true;
      });
  }

  get stageCleared(): boolean {
    return this.objectivesReady && this.progress.reachedExit;
  }

  getObjectiveDisplay(): { text: string; progress: string } {
    const parts: string[] = [];
    for (const o of this.stage.objectives) {
      if (o.type === 'eliminate') parts.push(`${o.label}: ${Math.min(this.progress.kills, o.target)}/${o.target}`);
      else if (o.type === 'destroy') parts.push(`${o.label}: ${Math.min(this.progress.destroyed, o.target)}/${o.target}`);
      else if (o.type === 'boss') parts.push(`${o.label}: ${Math.min(this.progress.bosses, o.target)}/${o.target}`);
      else parts.push(this.objectivesReady ? o.label : 'ล็อกอยู่: ทำภารกิจให้ครบเพื่อเปิดประตูทางออก');
    }
    return { text: this.stage.name, progress: parts.join('   |   ') };
  }

  destroy(): void {
    this.lightRT?.destroy();
  }
}
