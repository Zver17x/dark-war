import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SCENE_KEYS } from '../config/constants';
import { STAGES } from '../data/stages';
import { ENEMIES } from '../data/enemies';
import type { EnemyKind, HudState } from '../types';
import { Enemy, type AIState } from '../entities/Enemy';
import { Player } from '../entities/Player';
import { AudioManager } from '../managers/AudioManager';
import { EffectsManager } from '../managers/EffectsManager';
import { gameBridge, type SessionConfig } from '../managers/GameBridge';
import { CombatSystem } from '../systems/CombatSystem';
import { DifficultySystem } from '../systems/DifficultySystem';
import { EnemyAISystem, type AIContext } from '../systems/EnemyAISystem';
import { LifeSystem } from '../systems/LifeSystem';
import { ScoreSystem } from '../systems/ScoreSystem';
import { StageSystem } from '../systems/StageSystem';
import { WeaponSystem } from '../systems/WeaponSystem';
import { projectileTextureKey } from '../data/gunSkins';

function pickupLabel(type: 'medkit' | 'energy' | 'score'): string {
  return type === 'medkit' ? 'กระเป๋ายา' : type === 'energy' ? 'เซลล์พลังงาน' : 'คะแนนพิเศษ';
}

export class GameScene extends Phaser.Scene {
  private session!: SessionConfig;
  private stageSystem!: StageSystem;
  private player!: Player;
  private weaponSystem!: WeaponSystem;
  private combat!: CombatSystem;
  private aiSystem = new EnemyAISystem();
  private effects!: EffectsManager;
  private audio!: AudioManager;
  private lifeSystem!: LifeSystem;
  private scoreSystem!: ScoreSystem;
  private enemies: Enemy[] = [];
  private difficulty = DifficultySystem.get('normal');
  private timeUsed = 0;
  private enemiesDefeated = 0;
  private damageReceived = 0;
  private deathTimer = 0;
  private pendingRespawn = false;
  private stageFinished = false;
  private hudTimer = 0;
  private bossActive = false;
  private bossName = '';
  private bossHp = 0;
  private bossMaxHp = 0;
  private bossPhase = 1;
  private ambientTimer = 0;
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};
  private spawnedMinions = 0;
  private readonly qaToolsEnabled = import.meta.env.DEV || import.meta.env.VITE_QA_TOOLS === 'true';
  private stageColliders: Phaser.Physics.Arcade.Collider[] = [];

  constructor() {
    super(SCENE_KEYS.GAME);
  }

  init(data: SessionConfig): void {
    this.session = data;
  }

  create(): void {
    this.session = this.session ?? gameBridge.session!;
    this.audio = gameBridge.audio ?? new AudioManager(this.session.settings);
    gameBridge.audio = this.audio;
    this.audio.setWeapon(this.session.weapon);
    this.audio.playTrack('gameplay');
    this.effects = new EffectsManager(this, this.session.settings.graphics);
    this.lifeSystem = new LifeSystem();
    this.loadStage();
    this.setupKeyboardPauseFallback();
  }

  private setupKeyboardPauseFallback(): void {
    // Phaser keyboard ensures ESC works even if focus is not on the canvas
    if (this.input?.keyboard) {
      this.keys.esc = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    }
  }

  private addStageCollider(
    object1: Phaser.GameObjects.GameObject | Phaser.Physics.Arcade.Group | Phaser.Physics.Arcade.StaticGroup,
    object2: Phaser.GameObjects.GameObject | Phaser.Physics.Arcade.Group | Phaser.Physics.Arcade.StaticGroup,
    callback?: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
    processCallback?: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
  ): Phaser.Physics.Arcade.Collider {
    const collider = this.physics.add.collider(object1, object2, callback, processCallback);
    this.stageColliders.push(collider);
    return collider;
  }

  private addStageOverlap(
    object1: Phaser.GameObjects.GameObject | Phaser.Physics.Arcade.Group | Phaser.Physics.Arcade.StaticGroup,
    object2: Phaser.GameObjects.GameObject | Phaser.Physics.Arcade.Group | Phaser.Physics.Arcade.StaticGroup,
    callback?: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
    processCallback?: Phaser.Types.Physics.Arcade.ArcadePhysicsCallback,
  ): Phaser.Physics.Arcade.Collider {
    const collider = this.physics.add.overlap(object1, object2, callback, processCallback);
    this.stageColliders.push(collider);
    return collider;
  }

  private cleanup(): void {
    for (const collider of this.stageColliders) this.physics.world.removeCollider(collider);
    this.stageColliders = [];
    this.combat?.clear();
    this.player?.destroy();
    for (const e of this.enemies) e.destroy();
    this.enemies = [];
    this.stageSystem?.destroy();
    this.effects?.clear();
    this.tweens.killAll();
    this.time.removeAllEvents();
    // DisplayList.removeAll() only detaches children; destroy each one to avoid leaks on respawn.
    for (const obj of [...this.children.list]) obj.destroy();
    this.physics.world.resume();
  }

  private loadStage(): void {
    this.cleanup();
    const stageDef = STAGES[this.session.stageNumber - 1];
    // Physics bounds must match the full stage width, otherwise collideWorldBounds traps the player at x=960.
    this.physics.world.setBounds(0, 0, stageDef.width, GAME_HEIGHT);
    this.difficulty = DifficultySystem.get(this.session.difficulty);
    this.scoreSystem = new ScoreSystem(this.difficulty);
    this.timeUsed = 0;
    this.enemiesDefeated = 0;
    this.damageReceived = 0;
    this.deathTimer = 0;
    this.pendingRespawn = false;
    this.stageFinished = false;
    this.bossActive = false;
    this.bossName = '';
    this.bossHp = 0;
    this.bossMaxHp = 0;
    this.bossPhase = 1;
    this.spawnedMinions = 0;

    this.stageSystem = new StageSystem(this, stageDef, this.session.difficulty);
    this.player = new Player(this, stageDef.spawnX, stageDef.groundY - 2, this.session.appearance, this.session.gunSkin);
    this.weaponSystem = new WeaponSystem(this.session.weapon);

    this.cameras.main.setBounds(0, 0, stageDef.width, GAME_HEIGHT);
    this.cameras.main.startFollow(this.player.sprite, true, 0.12, 0.14, -120, 40);
    this.cameras.main.setBackgroundColor('#080b09');
    this.cameras.main.setDeadzone(140, 100);
    this.cameras.main.fadeIn(280, 0, 0, 0);

    this.combat = new CombatSystem(this, this.effects, this.audio, {
      onEnemyHit: (enemy, damage, x, y, _blocked) => this.handleEnemyHit(enemy, damage, x, y, _blocked),
      onPlayerHit: (damage, x, y) => this.handlePlayerHit(damage, x, y),
      onTargetHit: (target, damage, x, y) => this.handleTargetHit(target, damage, x, y),
    }, () => this.enemies);

    this.addStageCollider(this.player.sprite, this.stageSystem.solids);
    this.addStageCollider(this.player.sprite, this.stageSystem.movingGroup);
    this.addStageCollider(this.stageSystem.enemiesGroup, this.stageSystem.solids);
    this.addStageCollider(this.stageSystem.enemiesGroup, this.stageSystem.movingGroup);
    this.addStageOverlap(this.player.sprite, this.stageSystem.enemiesGroup, (_p, enemySprite) => {
      const enemy = (enemySprite as Phaser.Physics.Arcade.Sprite).getData('enemy') as Enemy | undefined;
      if (enemy && !enemy.isDead) this.handlePlayerHit(enemy.def.damage * 0.55 * this.difficulty.enemyDamage, enemy.x, enemy.centerY);
    });

    this.combat.attachCollisions(this.player, {
      enemies: this.stageSystem.enemiesGroup,
      targets: this.createTargetGroup(),
      solidGroups: [this.stageSystem.solids, this.stageSystem.movingGroup],
    });
    this.combat.attachEnemyOverlap(this.stageSystem.enemiesGroup);

    // Spawn enemies
    for (const spawn of stageDef.enemies) {
      this.spawnEnemy(spawn.x, spawn.y, spawn.kind, spawn.patrolMin ?? spawn.x - 80, spawn.patrolMax ?? spawn.x + 80, spawn.triggerX ?? null);
    }

    gameBridge.callbacks?.onToast(`ด่าน ${stageDef.number}: ${stageDef.name}`);
  }

  private targetGroup!: Phaser.Physics.Arcade.Group;
  private createTargetGroup(): Phaser.Physics.Arcade.Group {
    this.targetGroup = this.physics.add.group();
    for (const t of this.stageSystem.targets) {
      this.targetGroup.add(t.sprite);
    }
    return this.targetGroup;
  }

  private spawnEnemy(x: number, y: number, kind: EnemyKind, min: number, max: number, triggerX: number | null, isMinion = false): Enemy {
    const enemy = new Enemy(this, x, y, kind, min, max, triggerX, this.difficulty);
    enemy.sprite.setData('enemy', enemy);
    this.stageSystem.enemiesGroup.add(enemy.sprite);
    this.enemies.push(enemy);
    if (isMinion) enemy.activate();
    return enemy;
  }

  private aiContext(): AIContext {
    return {
      playerX: this.player.x,
      playerY: this.player.y - 16,
      stageWidth: this.stageSystem.stage.width,
      playerAlive: !this.player.isDead,
      difficulty: this.difficulty,
      effects: this.effects,
      audio: this.audio,
      fireProjectile: (x, y, angle, speed, damage, texture, scale) =>
        this.combat.spawnEnemyShot(x, y, angle, speed, damage, texture, scale ?? 1),
      telegraph: (x, y, kind, duration) => this.spawnTelegraph(x, y, kind, duration),
      telegraphBeam: (x, y, angle, damage) => this.fireBossBeam(x, y, angle, damage),
      mortarBarrage: (centerX, count, damage) => this.scheduleMortar(centerX, count, damage),
      summonMinions: (x, count) => this.summonMinions(x, count),
    };
  }

  private spawnTelegraph(x: number, y: number, kind: 'mortar' | 'beam' | 'slash' | 'volley', duration: number): void {
    this.audio.play('telegraph');
    const icon = this.add.image(x, y - 44, 'warning').setDepth(45);
    this.tweens.add({ targets: icon, alpha: 0.2, yoyo: true, repeat: Math.max(1, Math.floor(duration * 5)), duration: 110, onComplete: () => icon.destroy() });
    if (kind === 'beam') {
      const marker = this.add.rectangle(x, y, 140, 3, 0xff7a3c, 0.7).setDepth(44);
      marker.setRotation(0);
      this.tweens.add({ targets: marker, alpha: 0, duration: duration * 1000, onComplete: () => marker.destroy() });
    }
  }

  private scheduleMortar(centerX: number, count: number, damage: number): void {
    for (let i = 0; i < count; i++) {
      const x = Phaser.Math.Clamp(centerX + (i - (count - 1) / 2) * 78 + Phaser.Math.Between(-16, 16), 40, this.stageSystem.stage.width - 40);
      const marker = this.add.image(x, this.stageSystem.stage.groundY - 8, 'warning').setDepth(14).setScale(1.6);
      this.tweens.add({ targets: marker, alpha: 0.25, yoyo: true, repeat: 3, duration: 120, onComplete: () => marker.destroy() });
      this.time.delayedCall(850 + i * 110, () => {
        if (this.stageFinished || this.pendingRespawn) return;
        this.effects.explosion(x, this.stageSystem.stage.groundY - 12, 58);
        this.audio.play('explosion');
        this.shake(120, 0.004);
        if (Math.abs(this.player.x - x) < 55 && Math.abs(this.player.bodyBottom - this.stageSystem.stage.groundY) < 80) {
          this.handlePlayerHit(damage, x, this.stageSystem.stage.groundY);
        }
      });
    }
  }

  private fireBossBeam(x: number, y: number, angle: number, damage: number): void {
    this.time.delayedCall(750, () => {
      if (this.stageFinished || this.pendingRespawn) return;
      const len = 900;
      const ex = x + Math.cos(angle) * len;
      const ey = y + Math.sin(angle) * len;
      this.effects.beam(x, y, ex, ey, 0xff7a3c);
      this.audio.play('explosion');
      this.shake(180, 0.007);
      // Point-to-segment distance for player hit
      const t = Phaser.Math.Clamp(
        ((this.player.x - x) * Math.cos(angle) + (this.player.y - 16 - y) * Math.sin(angle)) / len,
        0, 1,
      );
      const px = x + Math.cos(angle) * len * t;
      const py = y + Math.sin(angle) * len * t;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y - 16, px, py) < 26) {
        this.handlePlayerHit(damage, px, py);
      }
    });
  }

  private summonMinions(x: number, count: number): void {
    for (let i = 0; i < count && this.spawnedMinions < 8; i++) {
      this.spawnedMinions++;
      const mx = Phaser.Math.Clamp(x + (i - 1) * 55, 60, this.stageSystem.stage.width - 60);
      const m = this.spawnEnemy(mx, this.stageSystem.stage.groundY - 2, 'basic', mx - 120, mx + 120, null, true);
      this.effects.burst(mx, m.centerY, 0xd94b3d, 8, 110);
    }
  }

  private handleEnemyHit(enemy: Enemy, damage: number, x: number, y: number, _blocked: boolean): void {
    if (enemy.isDead) return;
    const res = enemy.takeDamage(damage);
    this.audio.play(res.killed ? 'kill' : res.blocked ? 'hit' : 'hit');
    if (res.phaseChanged) {
      this.effects.explosion(enemy.x, enemy.centerY, 90);
      this.shake(220, 0.006);
      gameBridge.callbacks?.onToast(`${enemy.def.name} // เฟส ${enemy.phase}`);
      this.audio.play('bossIntro');
    }
    if (res.killed) {
      this.enemiesDefeated++;
      this.stageSystem.addKill();
      const pts = this.scoreSystem.enemyKill(enemy.def.score, enemy.id);
      this.effects.explosion(enemy.x, enemy.centerY, enemy.isBoss ? 110 : 36);
      this.audio.play(enemy.isBoss ? 'explosion' : 'kill');
      if (enemy.isBoss) {
        this.bossActive = false;
        this.stageSystem.addBossDefeat();
        this.scoreSystem.objective(600, `boss_${enemy.id}`);
        this.audio.playTrack('gameplay');
        this.shake(400, 0.012);
        gameBridge.callbacks?.onToast(`พิชิต ${enemy.def.name}  +${pts}`);
        this.time.delayedCall(1400, () => enemy.destroy());
      }
      this.updateBossHud(enemy);
    } else {
      this.effects.burst(x, y, res.blocked ? 0x72c7b8 : 0xffd28a, 3, 80);
      if (enemy.isBoss) this.updateBossHud(enemy);
    }
  }

  private updateBossHud(enemy: Enemy): void {
    if (!enemy.isBoss) return;
    if (enemy.isDead) {
      this.bossActive = false;
      return;
    }
    this.bossActive = true;
    this.bossName = enemy.def.name;
    this.bossHp = enemy.hp;
    this.bossMaxHp = enemy.maxHp;
    this.bossPhase = enemy.phase;
  }

  private handlePlayerHit(damage: number, x: number, y: number): boolean {
    const applied = this.player.takeDamage(damage);
    if (!applied) return false;
    this.damageReceived += damage;
    this.audio.play('hurt');
    this.effects.burst(this.player.x, this.player.y - 16, 0xd94b3d, 8, 120);
    this.shake(140, 0.006);
    this.cameras.main.flash(80, 110, 20, 15, false);
    void x; void y;
    if (this.player.isDead) {
      this.pendingRespawn = true;
      this.deathTimer = 1.3;
      this.audio.play('gameOver');
    }
    return true;
  }

  private handleTargetHit(targetObj: Phaser.GameObjects.GameObject, damage: number, x: number, y: number): void {
    const target = this.stageSystem.targets.find((t) => t.sprite === targetObj);
    if (!target || target.destroyed) return;
    const done = this.stageSystem.damageTarget(target, damage);
    this.audio.play('hit');
    this.effects.burst(x, y, 0xffc078, 6, 100);
    if (done) {
      this.scoreSystem.objective(300, target.def.id);
      this.effects.explosion(target.sprite.x, target.sprite.y, 55);
      this.audio.play('explosion');
      this.shake(160, 0.005);
      gameBridge.callbacks?.onToast(`ปิดการทำงาน ${target.def.label}`);
      this.checkObjectives();
    }
  }

  private checkObjectives(): void {
    if (this.stageSystem.objectivesReady && !this.stageFinished) {
      this.audio.play('objective');
      gameBridge.callbacks?.onToast('ทำภารกิจครบแล้ว — เดินทางไปยังทางออก');
    }
  }

  private shake(duration: number, intensity: number): void {
    if (this.session.settings.screenShake) this.cameras.main.shake(duration, intensity);
  }

  update(_time: number, delta: number): void {
    if (this.stageFinished) return;
    const dt = Math.min(delta / 1000, 0.05);
    const bridge = gameBridge;
    const input = bridge.input?.snapshot();
    if (!input) return;

    if (input.pausePressed || Phaser.Input.Keyboard.JustDown(this.keys.esc)) {
      bridge.callbacks?.onPause();
      return;
    }

    if (this.pendingRespawn) {
      this.deathTimer -= dt;
      this.combat.update(dt);
      this.effects.update(dt);
      this.emitHud();
      if (this.deathTimer <= 0) {
        const outcome = this.lifeSystem.loseLife();
        if (outcome === 'gameOver') {
          this.stageFinished = true;
          this.audio.playTrack('none');
          bridge.callbacks?.onGameOver({
            stageNumber: this.session.stageNumber,
            score: this.scoreSystem.score,
            livesUsed: this.lifeSystem.livesUsed,
            enemiesDefeated: this.enemiesDefeated,
          });
        } else {
          this.loadStage();
        }
      }
      bridge.input?.clearFrame();
      return;
    }

    this.timeUsed += dt;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 3.5;
      this.audio.playAmbient();
      if (this.session.settings.graphics !== 'low') {
        this.effects.smoke(this.player.x + Phaser.Math.Between(-160, 160), this.stageSystem.stage.groundY - 8);
      }
    }

    // Convert pointer client coords to world coordinates with exact canvas scaling
    const canvas = this.game.canvas;
    const rect = canvas.getBoundingClientRect();
    let aimWorldX = (input.pointerClientX - rect.left) * (GAME_WIDTH / Math.max(1, rect.width)) + this.cameras.main.scrollX;
    let aimWorldY = (input.pointerClientY - rect.top) * (GAME_HEIGHT / Math.max(1, rect.height)) + this.cameras.main.scrollY;
    // Touch auto-aim: lock onto the nearest visible hostile when no manual aim drag is active
    if (!input.hasPointerAim && !input.touchAimActive && input.fire) {
      let nearest: Enemy | null = null;
      let best = Infinity;
      for (const enemy of this.enemies) {
        if (enemy.isDead) continue;
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y - 20, enemy.x, enemy.centerY);
        if (d < best && d < 520) { best = d; nearest = enemy; }
      }
      if (nearest) {
        aimWorldX = nearest.x;
        aimWorldY = nearest.centerY;
      }
    }

    this.player.update(dt, input, aimWorldX, aimWorldY,
      () => { this.audio.play('jump'); this.effects.dust(this.player.x, this.player.y, 0); },
      () => this.audio.play('step'),
    );

    const weaponRes = this.weaponSystem.update(dt, input.fire, input.reloadPressed, input.specialPressed);
    if (weaponRes.startedReload) {
      this.audio.play('reload');
      this.player.triggerReload(this.weaponSystem.def.reloadTime);
    }
    if (weaponRes.finishedReload) this.audio.play('reloadDone');
    if (weaponRes.specialActivated) {
      this.audio.play('special');
      gameBridge.callbacks?.onToast(`สกิล: ${this.weaponSystem.def.specialName}`);
    }
    if (weaponRes.shots.length > 0) {
      this.player.triggerShoot();
      this.audio.play('shoot');
      this.shake(45, 0.0018);
      const m = this.player.muzzlePosition;
      this.effects.burst(m.x, m.y, this.weaponSystem.def.accent, 3, 95);
      for (const s of weaponRes.shots) {
        this.combat.spawnPlayerShot({
          x: m.x,
          y: m.y,
          angle: this.player.aimAngle + Phaser.Math.DegToRad(s.angleOffsetDeg),
          damage: s.damage,
          speed: s.speed,
          pierce: s.pierce,
          texture: projectileTextureKey(this.session.gunSkin),
          scale: s.scale,
          isSpecial: s.isSpecial,
          splashRadius: s.splashRadius,
        });
      }
    }
    if (weaponRes.railBeam) {
      this.combat.railBeam(
        this.player.muzzlePosition.x,
        this.player.muzzlePosition.y,
        this.player.aimAngle,
        weaponRes.railBeam.damage,
        weaponRes.railBeam.range,
        [this.stageSystem.solids, this.stageSystem.movingGroup],
      );
    }

    this.stageSystem.update(
      dt,
      this.player.x,
      this.cameras.main,
      this.player.isDead ? undefined : { body: this.player.body, sprite: this.player.sprite },
    );
    if (this.stageSystem.stage.lighting) {
      this.stageSystem.updateLighting(this.player.x, this.player.y, this.player.aimAngle, this.cameras.main);
    }

    // Pickups
    for (const p of this.stageSystem.pickups) {
      if (p.taken) continue;
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y - 18, p.sprite.x, p.sprite.y) < 26) {
        this.stageSystem.takePickup(p);
        const pts = this.scoreSystem.pickup(p.type, p.id);
        this.audio.play('pickup');
        this.effects.burst(p.sprite.x, p.sprite.y, p.type === 'medkit' ? 0xe36a4a : p.type === 'energy' ? 0x72c7b8 : 0xe6b455, 10, 100);
        if (p.type === 'medkit') this.player.hp = Math.min(this.player.maxHp, this.player.hp + 35);
        if (p.type === 'energy') this.weaponSystem.addAmmo(Math.ceil(this.weaponSystem.def.maxAmmo * 0.5));
        gameBridge.callbacks?.onToast(`รับไอเท็ม ${pickupLabel(p.type)}  +${pts}`);
      }
    }

    // AI
    const ctx = this.aiContext();
    for (const enemy of this.enemies) {
      if (enemy.isDead) continue;
      const wasActive = enemy.active;
      this.aiSystem.update(enemy, ctx, dt);
      if (!wasActive && enemy.active && enemy.isBoss) {
        this.bossName = enemy.def.name;
        this.bossMaxHp = enemy.maxHp;
        this.bossHp = enemy.hp;
        this.bossActive = true;
        this.audio.playTrack('boss');
        this.audio.play('bossIntro');
        this.shake(500, 0.008);
        gameBridge.callbacks?.onToast(`คำเตือน // ${enemy.def.name} ปรากฏตัว`);
      }
    }

    this.combat.update(dt);
    this.effects.update(dt);

    if (this.stageSystem.stageCleared) {
      this.finishStage();
    }

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) {
      this.hudTimer = 0.06;
      this.emitHud();
    }
    bridge.input?.clearFrame();
  }

  private emitHud(): void {
    const obj = this.stageSystem.getObjectiveDisplay();
    const boss = this.enemies.find((e) => e.isBoss && !e.isDead && e.active);
    if (boss) {
      this.bossActive = true;
      this.bossName = boss.def.name;
      this.bossHp = boss.hp;
      this.bossMaxHp = boss.maxHp;
      this.bossPhase = boss.phase;
    } else if (!this.enemies.some((e) => e.isBoss && !e.isDead)) {
      this.bossActive = false;
    }
    const stage = this.stageSystem.stage;
    let marker: HudState['objectiveMarker'] = null;
    let targetX: number | null = null;
    let targetY = stage.groundY;
    let markerLabel = '';
    if (this.stageSystem.objectivesReady) {
      targetX = stage.exitX;
      markerLabel = 'ประตูทางออก';
    } else {
      const targetObjective = stage.objectives.find((objective) => objective.type === 'destroy' && this.stageSystem.targets.some((target) => !target.destroyed));
      if (targetObjective) {
        const target = this.stageSystem.targets.filter((candidate) => !candidate.destroyed)
          .sort((a, b) => Math.abs(a.sprite.x - this.player.x) - Math.abs(b.sprite.x - this.player.x))[0];
        if (target) { targetX = target.sprite.x; targetY = target.sprite.y; markerLabel = target.def.label; }
      } else {
        const eliminationGoal = stage.objectives.find((objective) => objective.type === 'eliminate');
        const eliminatedNonBoss = this.enemies.filter((candidate) => !candidate.isBoss && candidate.isDead).length;
        const bossObjectiveReady = stage.objectives.some((objective) => objective.type === 'boss')
          && (!eliminationGoal || eliminatedNonBoss >= eliminationGoal.target);
        const boss = bossObjectiveReady ? this.enemies.find((candidate) => candidate.isBoss && !candidate.isDead) : undefined;
        const enemy = boss ?? this.enemies.filter((candidate) => !candidate.isDead)
          .sort((a, b) => Phaser.Math.Distance.Between(a.x, a.centerY, this.player.x, this.player.y) - Phaser.Math.Distance.Between(b.x, b.centerY, this.player.x, this.player.y))[0];
        if (enemy) { targetX = enemy.x; targetY = enemy.centerY; markerLabel = enemy.def.name; }
      }
    }
    if (targetX !== null) {
      const dx = targetX - this.player.x;
      const dy = targetY - this.player.y;
      marker = {
        label: markerLabel,
        direction: Math.abs(dx) < 24 && Math.abs(dy) < 60 ? 'here' : dx < 0 ? 'left' : 'right',
        distance: Phaser.Math.Distance.Between(this.player.x, this.player.y, targetX, targetY),
        completed: this.stageSystem.objectivesReady && Math.abs(dx) < 40,
      };
    }
    gameBridge.callbacks?.onHud({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      lives: this.lifeSystem.lives,
      score: this.scoreSystem.score,
      stageName: obj.text,
      stageNumber: this.session.stageNumber,
      weaponName: this.weaponSystem.def.name,
      ammo: this.weaponSystem.ammo,
      maxAmmo: this.weaponSystem.def.maxAmmo,
      reloading: this.weaponSystem.reloading,
      reloadProgress: this.weaponSystem.reloadProgress,
      specialCharge: this.weaponSystem.specialCharge,
      specialReady: this.weaponSystem.specialReady,
      dodgeReady: this.player.dodgeCooldown <= 0,
      objectiveText: obj.progress,
      objectiveProgress: `กำจัดได้ ${this.enemies.filter((e) => e.isDead).length} ตัว`,
      objectiveMarker: marker,
      timeUsed: this.timeUsed,
      boss: this.bossActive ? { name: this.bossName, hp: this.bossHp, maxHp: this.bossMaxHp, phase: this.bossPhase } : null,
    });
  }

  private finishStage(): void {
    if (this.stageFinished) return;
    this.stageFinished = true;
    const stage = this.stageSystem.stage;
    const bonuses = this.scoreSystem.finalBonuses({
      timeUsed: this.timeUsed,
      parTime: stage.parTime,
      hpRatio: this.player.hp / this.player.maxHp,
      lives: this.lifeSystem.lives,
    });
    void bonuses;
    const thresholds = DifficultySystem.starThresholds(stage.starThresholds, this.session.difficulty);
    const stars = DifficultySystem.calculateStars(this.scoreSystem.score, thresholds);
    const recorded = gameBridge.save?.recordStageResult({
      stageNumber: stage.number,
      score: this.scoreSystem.score,
      stars,
      timeUsed: this.timeUsed,
      remainingLives: this.lifeSystem.lives,
      weapon: this.session.weapon,
    }) ?? { newHighScore: false, newStageUnlocked: null };
    this.audio.playTrack('none');
    this.audio.play('victory');
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.time.delayedCall(400, () => {
      gameBridge.callbacks?.onResult({
        stageNumber: stage.number,
        stageName: stage.name,
        difficulty: this.session.difficulty,
        score: this.scoreSystem.score,
        timeUsed: this.timeUsed,
        enemiesDefeated: this.enemiesDefeated,
        damageReceived: this.damageReceived,
        remainingLives: this.lifeSystem.lives,
        stars,
        starThresholds: thresholds,
        newHighScore: recorded.newHighScore,
        newStageUnlocked: recorded.newStageUnlocked,
        isCampaignComplete: stage.number === 5,
      });
    });
  }

  // Inspection helpers for automated tests (read-only state snapshot)
  getDebugState(): Record<string, unknown> {
    if (!this.qaToolsEnabled) return {};
    return {
      stage: this.session.stageNumber,
      difficulty: this.session.difficulty,
      weapon: this.session.weapon,
      playerHp: this.player?.hp,
      playerX: this.player?.x,
      lives: this.lifeSystem?.lives,
      score: this.scoreSystem?.score,
      ammo: this.weaponSystem?.ammo,
      enemiesAlive: this.enemies.filter((e) => !e.isDead).length,
      enemiesDefeated: this.enemiesDefeated,
      aiStates: this.enemies.filter((e) => !e.isDead).map((e) => `${e.kind}:${e.state}` as AIState | string).slice(0, 6),
      bossActive: this.bossActive,
      bossHp: this.bossHp,
      stageCleared: this.stageSystem?.stageCleared ?? false,
      objectivesReady: this.stageSystem?.objectivesReady,
      pickupsTotal: this.stageSystem?.pickups.length,
      targetsTotal: this.stageSystem?.targets.length,
      enemiesTotal: this.enemies.length,
      enemyDefs: ENEMIES[this.enemies[0]?.kind ?? 'basic'].name,
    };
  }

  // Test helper: clear remaining objectives (used only by automated QA harness)
  qaCompleteObjectives(): void {
    if (!this.qaToolsEnabled) return;
    for (const t of this.stageSystem.targets) {
      if (!t.destroyed) {
        this.scoreSystem.objective(300, t.def.id);
        this.stageSystem.damageTarget(t, t.hp);
      }
    }
    for (const e of this.enemies) {
      if (!e.isDead) this.handleEnemyHit(e, e.hp + 1000, e.x, e.centerY, false);
    }
    this.stageSystem.addKill();
    this.checkObjectives();
  }

  qaMovePlayerToExit(): void {
    if (!this.qaToolsEnabled) return;
    this.player.sprite.setPosition(this.stageSystem.stage.exitX, this.stageSystem.stage.groundY - 2);
  }

  qaDamagePlayer(amount: number): void {
    if (!this.qaToolsEnabled) return;
    this.handlePlayerHit(amount, this.player.x, this.player.y);
  }
}
