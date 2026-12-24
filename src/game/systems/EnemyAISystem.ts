import Phaser from 'phaser';
import type { DifficultyDef } from '../data/difficulties';
import type { Enemy } from '../entities/Enemy';
import type { EffectsManager } from '../managers/EffectsManager';
import type { AudioManager } from '../managers/AudioManager';

export interface AIContext {
  playerX: number;
  playerY: number;
  stageWidth: number;
  playerAlive: boolean;
  difficulty: DifficultyDef;
  effects: EffectsManager;
  audio: AudioManager;
  fireProjectile: (x: number, y: number, angle: number, speed: number, damage: number, texture: string, scale?: number) => void;
  telegraph: (x: number, y: number, kind: 'mortar' | 'beam' | 'slash' | 'volley', duration: number) => void;
  telegraphBeam: (x: number, y: number, angle: number, damage: number) => void;
  mortarBarrage: (centerX: number, count: number, damage: number) => void;
  summonMinions: (x: number, count: number) => void;
}

export class EnemyAISystem {
  update(enemy: Enemy, ctx: AIContext, dt: number): void {
    if (enemy.isDead) return;
    enemy.updateVisual(dt);

    // Trigger-gated enemies (bosses) remain idle until the player crosses their activation line.
    // Regular patrol enemies have triggerX === null and run their FSM from the start.
    if (enemy.triggerX !== null && !enemy.active) {
      if (ctx.playerX >= enemy.triggerX) {
        enemy.activate();
        enemy.setState('detect', ctx.difficulty.reactionTime);
        ctx.audio.play('bossIntro');
      } else {
        enemy.body.setVelocityX(0);
        return;
      }
    }

    const def = enemy.def;
    const diff = ctx.difficulty;
    const dx = ctx.playerX - enemy.x;
    const dy = ctx.playerY - enemy.centerY;
    const dir: 1 | -1 = dx >= 0 ? 1 : -1;
    const detectRange = def.detectionRange * diff.detectionRange;
    const canSee = ctx.playerAlive && Math.abs(dx) < detectRange && Math.abs(dy) < 220;
    const onGround = enemy.body.blocked.down || enemy.body.touching.down;

    enemy.fireCooldown = Math.max(-0.2, enemy.fireCooldown - dt * diff.enemyFireRate);
    enemy.specialCooldown = Math.max(0, enemy.specialCooldown - dt);
    enemy.stateTimer = Math.max(0, enemy.stateTimer - dt);
    enemy.dashTimer = Math.max(0, enemy.dashTimer - dt);

    if (enemy.dashTimer > 0) {
      enemy.body.setVelocityX(enemy.facing * def.speed * 2.9);
      if (onGround && Math.random() < 0.35) ctx.effects.dust(enemy.x, enemy.y, enemy.facing);
      return;
    }

    switch (enemy.state) {
      case 'patrol': {
        if (canSee) {
          enemy.setState('detect', diff.reactionTime);
          break;
        }
        const min = enemy.patrolMin;
        const max = enemy.patrolMax;
        if (enemy.x <= min + 8) enemy.setFacing(1);
        else if (enemy.x >= max - 8) enemy.setFacing(-1);
        enemy.body.setVelocityX(enemy.facing * def.speed * 0.55);
        if (onGround && (enemy.body.blocked.left || enemy.body.blocked.right)) {
          enemy.body.setVelocityY(-380);
        }
        break;
      }
      case 'detect': {
        enemy.body.setVelocityX(0);
        enemy.setFacing(dir);
        if (enemy.stateTimer <= 0) {
          if (!canSee) enemy.setState('patrol');
          else if (Math.abs(dx) > def.preferredRange * 1.25) enemy.setState('pursuit', 2.2);
          else enemy.setState('attack', 1.4);
        }
        break;
      }
      case 'pursuit': {
        if (!canSee && enemy.stateTimer <= 0) {
          enemy.setState('patrol');
          break;
        }
        enemy.setFacing(dir);
        if (Math.abs(dx) <= def.preferredRange) {
          enemy.setState('attack', 1.5);
          break;
        }
        enemy.body.setVelocityX(dir * def.speed);
        if (onGround && enemy.body.blocked.left || (onGround && enemy.body.blocked.right)) {
          enemy.body.setVelocityY(-380);
        }
        if (enemy.specialCooldown <= 0 && def.specialCooldown > 0 && Math.abs(dx) < 360) {
          this.triggerSpecial(enemy, ctx, dir);
        }
        if (enemy.stateTimer <= 0) this.beginReposition(enemy, dx);
        break;
      }
      case 'attack': {
        enemy.setFacing(dir);
        enemy.body.setVelocityX(0);
        if (!canSee) {
          enemy.setState('patrol');
          break;
        }
        // Retreat when low HP (for retreat-capable kinds)
        if (def.retreatHpRatio > 0 && enemy.hp / enemy.maxHp <= def.retreatHpRatio && Math.abs(dx) < 150) {
          enemy.setState('retreat', 1.3);
          break;
        }
        if (Math.abs(dx) > def.preferredRange * 1.4) {
          enemy.setState('pursuit', 2);
          break;
        }
        if (enemy.specialCooldown <= 0 && def.specialCooldown > 0) {
          this.triggerSpecial(enemy, ctx, dir);
          break;
        }
        // Reposition occasionally to avoid static turrets
        if (enemy.stateTimer <= 0 && Math.random() < 0.45) {
          this.beginReposition(enemy, dx);
          break;
        }
        if (enemy.fireCooldown <= 0) {
          this.firePrimary(enemy, ctx, dx, dy);
          enemy.fireCooldown = 1 / def.fireRate / (enemy.isBoss ? 1 + (enemy.phase - 1) * 0.25 : 1);
          enemy.telegraphTimer = 0.12;
        }
        break;
      }
      case 'reposition': {
        const targetDir = enemy.repositionDir;
        enemy.setFacing(targetDir);
        if (enemy.stateTimer <= 0 || enemy.x < enemy.patrolMin - 120 || enemy.x > enemy.patrolMax + 120) {
          enemy.setState(canSee ? 'attack' : 'patrol', 1.2);
          enemy.body.setVelocityX(0);
          break;
        }
        enemy.body.setVelocityX(targetDir * def.speed * 0.85);
        if (onGround && ((enemy.body.blocked.left || enemy.body.blocked.right) || Math.random() < 0.02)) {
          enemy.body.setVelocityY(-420);
        }
        break;
      }
      case 'retreat': {
        enemy.setFacing(dir === 1 ? -1 : 1);
        enemy.body.setVelocityX(-dir * def.speed * 1.15);
        if (enemy.stateTimer <= 0 || Math.abs(dx) > 260) {
          enemy.setState('attack', 1.3);
        }
        break;
      }
      case 'special': {
        enemy.body.setVelocityX(0);
        if (enemy.stateTimer <= 0) {
          enemy.setState(canSee ? 'attack' : 'patrol', 1.1);
        }
        break;
      }
    }
  }

  private beginReposition(enemy: Enemy, dx: number): void {
    const towardPlayer: 1 | -1 = dx >= 0 ? 1 : -1;
    enemy.repositionDir = Math.random() < enemy.def.aggression ? towardPlayer : (towardPlayer === 1 ? -1 : 1);
    enemy.setState('reposition', 0.8 + Math.random() * 0.5);
  }

  private firePrimary(enemy: Enemy, ctx: AIContext, dx: number, dy: number): void {
    const def = enemy.def;
    const diff = ctx.difficulty;
    const damage = def.damage * diff.enemyDamage;
    const baseAngle = Math.atan2(dy, dx);
    const tex = enemy.kind === 'elite' || enemy.kind === 'miniboss_stalker'
      ? 'proj_elite'
      : enemy.isBoss ? 'proj_boss' : 'proj_enemy';
    const speed = def.projectileSpeed;
    const sx = enemy.x + enemy.facing * (def.width * 0.4);
    const sy = enemy.centerY - 4;

    if (enemy.kind === 'heavy') {
      for (const off of [-0.12, 0, 0.12]) {
        ctx.fireProjectile(sx, sy, baseAngle + off, speed, damage, tex, 1.1);
      }
    } else if (enemy.kind === 'miniboss_warden') {
      const count = enemy.phase >= 2 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 0.17;
        ctx.fireProjectile(sx, sy, baseAngle + off, speed, damage, tex, 1.2);
      }
    } else if (enemy.kind === 'boss_vex') {
      const count = 2 + enemy.phase;
      for (let i = 0; i < count; i++) {
        const off = (i - (count - 1) / 2) * 0.14;
        ctx.fireProjectile(sx, sy, baseAngle + off, speed, damage, tex, 1.25);
      }
    } else {
      ctx.fireProjectile(sx, sy, baseAngle, speed, damage, tex, 1);
    }
    ctx.audio.play('enemyShoot');
    ctx.effects.burst(sx, sy, 0xffb26b, 3, 70);
  }

  private triggerSpecial(enemy: Enemy, ctx: AIContext, dir: 1 | -1): void {
    const def = enemy.def;
    const diff = ctx.difficulty;
    const damage = def.damage * diff.enemyDamage;
    enemy.specialCooldown = def.specialCooldown / diff.enemyFireRate;
    enemy.setState('special', 0.65);
    enemy.telegraphTimer = 0.55;
    enemy.telegraphKind = def.specialName;
    ctx.audio.play('telegraph');

    switch (enemy.kind) {
      case 'fast':
        enemy.dashTimer = 0.38;
        enemy.setFacing(dir);
        ctx.effects.dust(enemy.x, enemy.y, dir);
        break;
      case 'heavy':
        for (let i = -2; i <= 2; i++) {
          ctx.fireProjectile(enemy.x + dir * 12, enemy.centerY, Math.atan2(ctx.playerY - enemy.centerY, ctx.playerX - enemy.x) + i * 0.14, def.projectileSpeed * 0.9, damage, 'proj_enemy', 1.1);
        }
        break;
      case 'special':
        enemy.shieldTimer = 2.6;
        ctx.effects.burst(enemy.x, enemy.centerY, 0x72c7b8, 12, 100);
        break;
      case 'elite': {
        const blinkX = Phaser.Math.Clamp(ctx.playerX - dir * 150, 60, Math.max(60, ctx.stageWidth - 60));
        enemy.sprite.setPosition(blinkX, Math.min(enemy.y, ctx.playerY + 40));
        ctx.effects.burst(enemy.x, enemy.centerY, 0xc07be0, 10, 110);
        for (const off of [-0.12, 0.12]) {
          ctx.fireProjectile(enemy.x + dir * 10, enemy.centerY, Math.atan2(ctx.playerY - enemy.centerY, ctx.playerX - enemy.x) + off, def.projectileSpeed, damage, 'proj_elite', 1.1);
        }
        break;
      }
      case 'miniboss_warden':
        ctx.telegraph(enemy.x, enemy.centerY, 'volley', 0.55);
        ctx.mortarBarrage(ctx.playerX, enemy.phase >= 2 ? 4 : 3, damage * 1.2);
        break;
      case 'miniboss_stalker': {
        ctx.telegraph(enemy.x, enemy.centerY, 'slash', 0.45);
        enemy.dashTimer = 0.45;
        enemy.setFacing(dir);
        for (let i = -1; i <= 1; i++) {
          ctx.fireProjectile(enemy.x, enemy.centerY, Math.atan2(ctx.playerY - enemy.centerY, ctx.playerX - enemy.x) + i * 0.2, def.projectileSpeed * 1.15, damage, 'proj_elite', 1.2);
        }
        break;
      }
      case 'boss_vex': {
        const attack = enemy.bossAttackIndex++ % 4;
        if (attack === 0) {
          ctx.telegraph(enemy.x, enemy.centerY, 'volley', 0.65);
          const count = 5 + enemy.phase * 2;
          for (let i = 0; i < count; i++) {
            const off = (i - (count - 1) / 2) * 0.15;
            ctx.fireProjectile(enemy.x + dir * 20, enemy.centerY, Math.atan2(ctx.playerY - enemy.centerY, ctx.playerX - enemy.x) + off, def.projectileSpeed, damage, 'proj_boss', 1.3);
          }
        } else if (attack === 1) {
          ctx.telegraph(ctx.playerX, 450, 'mortar', 0.9);
          ctx.mortarBarrage(ctx.playerX, 3 + enemy.phase, damage * 1.25);
        } else if (attack === 2) {
          const angle = Math.atan2(ctx.playerY - enemy.centerY, ctx.playerX - enemy.x);
          ctx.telegraph(enemy.x, enemy.centerY, 'beam', 0.8);
          ctx.telegraphBeam(enemy.x, enemy.centerY, angle, damage * 1.6);
        } else {
          ctx.telegraph(enemy.x, enemy.centerY, 'volley', 0.6);
          ctx.summonMinions(enemy.x - dir * 80, enemy.phase >= 3 ? 3 : 2);
        }
        break;
      }
    }
  }
}
