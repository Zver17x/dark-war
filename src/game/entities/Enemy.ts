import Phaser from 'phaser';
import { enemySpec, type AnimState } from '../assets/PixelArt';
import { ENEMIES, type EnemyDef } from '../data/enemies';
import type { DifficultyDef } from '../data/difficulties';
import type { EnemyKind } from '../types';

export type AIState =
  | 'patrol'
  | 'detect'
  | 'pursuit'
  | 'reposition'
  | 'retreat'
  | 'attack'
  | 'special'
  | 'dead';

export class Enemy {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  readonly kind: EnemyKind;
  readonly def: EnemyDef;
  readonly id: number;
  hp: number;
  maxHp: number;
  state: AIState = 'patrol';
  stateTimer = 0;
  facing: 1 | -1 = -1;
  repositionDir: 1 | -1 = -1;
  patrolMin: number;
  patrolMax: number;
  triggerX: number | null;
  active = false;
  specialCooldown: number;
  fireCooldown = 0.8;
  shieldTimer = 0;
  dashTimer = 0;
  phase = 1;
  telegraphTimer = 0;
  telegraphKind = '';
  bossAttackIndex = 0;
  private hurtTimer = 0;
  private animState: AnimState = 'idle';
  private static nextId = 1;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    kind: EnemyKind,
    patrolMin: number,
    patrolMax: number,
    triggerX: number | null,
    difficulty: DifficultyDef,
  ) {
    this.id = Enemy.nextId++;
    this.kind = kind;
    this.def = ENEMIES[kind];
    this.patrolMin = patrolMin;
    this.patrolMax = patrolMax;
    this.triggerX = triggerX;
    this.maxHp = Math.round(this.def.hp * (this.def.isBoss ? difficulty.bossHp : difficulty.enemyHp));
    this.hp = this.maxHp;
    this.specialCooldown = this.def.specialCooldown * 0.7;

    const spec = enemySpec(kind);
    this.sprite = scene.physics.add.sprite(x, y, `enemy_${kind}_idle_0`);
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setCollideWorldBounds(true);
    this.sprite.setDepth(this.def.isBoss ? 18 : 16);
    this.sprite.body!.setSize(spec.scaleW * 0.55, spec.scaleH * 0.88);
    this.sprite.body!.setOffset(spec.scaleW * 0.22, spec.scaleH * 0.1);
    this.sprite.play(`enemy_${kind}_idle`, true);
    this.sprite.setFlipX(true);
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  get body(): Phaser.Physics.Arcade.Body {
    return this.sprite.body as Phaser.Physics.Arcade.Body;
  }

  get isDead(): boolean {
    return this.state === 'dead';
  }

  get isBoss(): boolean {
    return this.def.isBoss;
  }

  get centerY(): number {
    return this.sprite.y - this.def.height * 0.55;
  }

  activate(): void {
    this.active = true;
  }

  setState(state: AIState, timer = 0): void {
    if (this.state === state) return;
    this.state = state;
    this.stateTimer = timer;
  }

  setFacing(dir: 1 | -1): void {
    this.facing = dir;
    this.sprite.setFlipX(dir < 0);
  }

  takeDamage(amount: number): { killed: boolean; blocked: boolean; phaseChanged: boolean } {
    if (this.isDead) return { killed: false, blocked: false, phaseChanged: false };
    const blocked = this.shieldTimer > 0;
    const actual = blocked ? amount * 0.35 : amount;
    this.hp = Math.max(0, this.hp - actual);
    this.hurtTimer = 0.12;
    this.sprite.setTintFill(0xffffff);
    let phaseChanged = false;
    if (this.isBoss) {
      const ratio = this.hp / this.maxHp;
      const newPhase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
      if (newPhase > this.phase) {
        this.phase = newPhase;
        phaseChanged = true;
      }
    }
    if (this.hp <= 0) {
      this.die();
      return { killed: true, blocked, phaseChanged };
    }
    return { killed: false, blocked, phaseChanged };
  }

  die(): void {
    this.setState('dead');
    this.sprite.setVelocity(0, 0);
    this.sprite.setTint(0xffffff);
    this.sprite.play(`enemy_${this.kind}_death`, true);
    this.sprite.setDepth(12);
  }

  updateVisual(dt: number): void {
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    this.telegraphTimer = Math.max(0, this.telegraphTimer - dt);
    if (this.hurtTimer <= 0) {
      if (this.shieldTimer > 0) this.sprite.setTint(0x72c7b8);
      else this.sprite.clearTint();
    }
    if (this.isDead) return;
    let state: AnimState;
    if (this.telegraphTimer > 0) state = 'aim';
    else if (!this.body.blocked.down && !this.body.touching.down) state = this.body.velocity.y < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.body.velocity.x) > 22) state = 'run';
    else state = 'idle';
    if (this.animState !== state) {
      this.animState = state;
      this.sprite.play(`enemy_${this.kind}_${state}`, true);
    }
    this.sprite.setFlipX(this.facing < 0);
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
