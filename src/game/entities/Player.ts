import Phaser from 'phaser';
import { createAnimationManager, generateGunSkinTextures, generatePlayerTextures } from '../assets/PixelArtFactory';
import type { AnimState } from '../assets/PixelArt';
import type { AppearanceConfig } from '../types';
import type { InputSnapshot } from '../managers/InputManager';
import { gunTextureKey } from '../data/gunSkins';

export const PLAYER_MAX_HP = 100;
const MOVE_SPEED = 235;
const JUMP_VELOCITY = -525;
const DODGE_SPEED = 570;
const DODGE_DURATION = 0.2;
const DODGE_COOLDOWN = 1.15;

export class Player {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  readonly gun: Phaser.GameObjects.Image;
  readonly muzzle: Phaser.GameObjects.Image;
  private scene: Phaser.Scene;
  hp = PLAYER_MAX_HP;
  readonly maxHp = PLAYER_MAX_HP;
  aimAngle = 0;
  facing: 1 | -1 = 1;
  invulnTimer = 0;
  dodgeTimer = 0;
  dodgeCooldown = 0;
  dodgeDir: 1 | -1 = 1;
  private hurtTimer = 0;
  private shootTimer = 0;
  private reloadAnimTimer = 0;
  private animState: AnimState = 'idle';
  private stepTimer = 0;
  private dead = false;
  private appearance: AppearanceConfig;

  constructor(scene: Phaser.Scene, x: number, y: number, appearance: AppearanceConfig, gunSkinId: string) {
    this.scene = scene;
    this.appearance = appearance;
    // Load only the selected weapon skin into Phaser's runtime texture cache.
    generateGunSkinTextures(scene, gunSkinId);
    // Rebuild textures and their animation frame references from the selected loadout before spawning.
    this.refreshAppearanceTextures();
    this.sprite = scene.physics.add.sprite(x, y, 'player_idle_0');
    this.sprite.setOrigin(0.5, 1);
    this.sprite.setDepth(20);
    this.sprite.setCollideWorldBounds(true);
    this.sprite.body!.setSize(14, 32);
    this.sprite.body!.setOffset(11, 4);

    this.gun = scene.add.image(x + 8, y - 22, gunTextureKey(gunSkinId));
    this.gun.setOrigin(0.12, 0.5);
    this.gun.setDepth(21);

    this.muzzle = scene.add.image(x, y, 'muzzle');
    this.muzzle.setOrigin(0, 0.5);
    this.muzzle.setDepth(22);
    this.muzzle.setVisible(false);
  }

  setWeapon(weaponId: string): void {
    this.gun.setTexture(`gun_${weaponId}`);
  }

  setGunSkin(skinId: string): void {
    this.gun.setTexture(gunTextureKey(skinId));
  }

  private refreshAppearanceTextures(): void {
    generatePlayerTextures(this.scene, this.appearance, true);
    createAnimationManager(this.scene, 'player', {
      idle: ['player_idle_0', 'player_idle_1'],
      run: Array.from({ length: 6 }, (_, i) => `player_run_${i}`),
      jump: ['player_jump_0'],
      fall: ['player_fall_0'],
      aim: ['player_aim_0'],
      shoot: ['player_shoot_0', 'player_shoot_1'],
      reload: ['player_reload_0', 'player_reload_1', 'player_reload_2'],
      dodge: ['player_dodge_0'],
      hurt: ['player_hurt_0'],
      death: ['player_death_0', 'player_death_1', 'player_death_2'],
    });
  }

  setAppearance(appearance: AppearanceConfig): void {
    this.appearance = appearance;
    this.refreshAppearanceTextures();
    this.sprite.setTexture('player_idle_0');
  }

  getAppearance(): AppearanceConfig {
    return this.appearance;
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  get bodyBottom(): number {
    return this.sprite.y;
  }

  get body(): Phaser.Physics.Arcade.Body {
    return this.sprite.body as Phaser.Physics.Arcade.Body;
  }

  get isDead(): boolean {
    return this.dead;
  }

  get isInvulnerable(): boolean {
    return this.invulnTimer > 0 || this.dodgeTimer > 0;
  }

  get shoulder(): { x: number; y: number } {
    return { x: this.sprite.x + this.facing * 2, y: this.sprite.y - 24 };
  }

  get muzzlePosition(): { x: number; y: number } {
    const s = this.shoulder;
    return {
      x: s.x + Math.cos(this.aimAngle) * 24,
      y: s.y + Math.sin(this.aimAngle) * 24,
    };
  }

  respawn(x: number, y: number): void {
    this.dead = false;
    this.hp = this.maxHp;
    this.invulnTimer = 1.4;
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.hurtTimer = 0;
    this.sprite.enableBody(true, x, y, true, true);
    this.sprite.setAlpha(1);
    this.sprite.setTint(0xffffff);
    this.sprite.setVelocity(0, 0);
    this.setAnim('idle', true);
    this.gun.setVisible(true);
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.sprite.setVelocity(this.facing * -90, -220);
    this.setAnim('death', true);
    this.gun.setVisible(false);
    this.muzzle.setVisible(false);
  }

  takeDamage(amount: number): boolean {
    if (this.dead || this.isInvulnerable) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.85;
    this.hurtTimer = 0.24;
    this.setVelocityX(this.facing * -130);
    this.setVelocityY(-160);
    if (this.hp <= 0) this.die();
    else this.setAnim('hurt', true);
    return true;
  }

  setVelocityX(v: number): void {
    if (!this.dead) this.body.setVelocityX(v);
  }

  setVelocityY(v: number): void {
    if (!this.dead) this.body.setVelocityY(v);
  }

  triggerShoot(): void {
    this.shootTimer = 0.11;
    this.muzzle.setVisible(true);
    this.muzzle.setPosition(this.muzzlePosition.x, this.muzzlePosition.y);
    this.muzzle.setRotation(this.aimAngle);
    this.muzzle.setFlipY(this.facing < 0);
  }

  triggerReload(duration: number): void {
    this.reloadAnimTimer = duration;
  }

  hideMuzzle(): void {
    this.muzzle.setVisible(false);
  }

  update(
    dt: number,
    input: InputSnapshot,
    aimWorldX: number,
    aimWorldY: number,
    onJump?: () => void,
    onStep?: () => void,
  ): void {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.shootTimer = Math.max(0, this.shootTimer - dt);
    this.reloadAnimTimer = Math.max(0, this.reloadAnimTimer - dt);
    if (this.shootTimer <= 0) this.muzzle.setVisible(false);

    // Blink when invulnerable (but not while dodging)
    if (!this.dead && this.invulnTimer > 0 && this.dodgeTimer <= 0) {
      this.sprite.setAlpha(Math.floor(this.invulnTimer * 16) % 2 === 0 ? 0.45 : 1);
    } else if (!this.dead) {
      this.sprite.setAlpha(1);
    }

    if (this.dead) {
      this.gun.setVisible(false);
      return;
    }

    const onGround = this.body.blocked.down || this.body.touching.down;
    const shoulder = this.shoulder;
    if (input.touchAimActive) {
      this.aimAngle = Math.atan2(input.touchAimY, input.touchAimX);
    } else if (Math.abs(input.moveY) > 0.15) {
      // W/S (and vertical joystick movement when not aiming) select vertical fire direction.
      this.aimAngle = input.moveY < 0 ? -Math.PI / 2 : Math.PI / 2;
    } else if (input.hasPointerAim) {
      this.aimAngle = Math.atan2(aimWorldY - shoulder.y, aimWorldX - shoulder.x);
    } else {
      this.aimAngle = this.facing === 1 ? 0 : Math.PI;
    }
    if (Math.abs(Math.cos(this.aimAngle)) > 0.1) this.facing = Math.cos(this.aimAngle) >= 0 ? 1 : -1;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.setVelocityX(this.dodgeDir * DODGE_SPEED);
      if (this.dodgeTimer <= 0) this.dodgeCooldown = DODGE_COOLDOWN;
    } else if (this.hurtTimer <= 0) {
      const move = Phaser.Math.Clamp(input.moveX, -1, 1);
      this.setVelocityX(move * MOVE_SPEED);
      if (input.jumpPressed && onGround) {
        this.setVelocityY(JUMP_VELOCITY);
        onJump?.();
      }
    }

    if (input.dodgePressed && this.dodgeCooldown <= 0 && this.dodgeTimer <= 0) {
      this.dodgeTimer = DODGE_DURATION;
      this.dodgeDir = Phaser.Math.Clamp(input.moveX, -1, 1) !== 0
        ? (input.moveX > 0 ? 1 : -1)
        : this.facing;
      this.invulnTimer = Math.max(this.invulnTimer, DODGE_DURATION + 0.08);
      this.setAnim('dodge', true);
    }

    // Animation selection
    let state: AnimState;
    if (this.hurtTimer > 0) state = 'hurt';
    else if (this.dodgeTimer > 0) state = 'dodge';
    else if (this.reloadAnimTimer > 0) state = 'reload';
    else if (this.shootTimer > 0) state = 'shoot';
    else if (!onGround) state = this.body.velocity.y < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.body.velocity.x) > 20) state = 'run';
    else state = 'idle';
    this.sprite.setFlipX(this.facing < 0);
    this.setAnim(state, false);

    // Footstep sound cadence
    if (state === 'run') {
      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = 0.26;
        onStep?.();
      }
    } else {
      this.stepTimer = 0;
    }

    // Position gun and flash
    const s = this.shoulder;
    this.gun.setPosition(s.x + this.facing * 4, s.y);
    this.gun.setRotation(this.aimAngle);
    this.gun.setFlipY(this.facing < 0);
    this.gun.setVisible(true);
    if (this.muzzle.visible) {
      const m = this.muzzlePosition;
      this.muzzle.setPosition(m.x, m.y);
      this.muzzle.setRotation(this.aimAngle);
      this.muzzle.setFlipY(this.facing < 0);
    }
  }

  private setAnim(state: AnimState, forceRestart: boolean): void {
    if (this.animState === state && !forceRestart) return;
    this.animState = state;
    this.sprite.setFlipX(this.facing < 0);
    this.sprite.play(`player_${state}`, true);
  }

  destroy(): void {
    this.sprite.destroy();
    this.gun.destroy();
    this.muzzle.destroy();
  }
}
