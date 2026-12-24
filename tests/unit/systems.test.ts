import { describe, expect, it } from 'vitest';
import { SaveSystem } from '../../src/game/systems/SaveSystem';
import { WeaponSystem } from '../../src/game/systems/WeaponSystem';
import { ScoreSystem } from '../../src/game/systems/ScoreSystem';
import { LifeSystem } from '../../src/game/systems/LifeSystem';
import { DifficultySystem } from '../../src/game/systems/DifficultySystem';
import { SAVE_KEY } from '../../src/game/config/constants';
import { STAGES } from '../../src/game/data/stages';
import { WEAPONS, WEAPON_ORDER } from '../../src/game/data/weapons';
import { DIFFICULTIES } from '../../src/game/data/difficulties';
import { ENEMIES } from '../../src/game/data/enemies';
import { ALL_GUN_SKINS, GUN_SKINS } from '../../src/game/data/gunSkins';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    removeItem: (k: string) => { map.delete(k); },
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

describe('SaveSystem', () => {
  it('starts with only stage 1 unlocked', () => {
    const s = new SaveSystem(memoryStorage());
    expect(s.get().unlockedStage).toBe(1);
    expect(s.get().selectedDifficulty).toBe('normal');
    expect(s.get().settings.keyBindings.jump).toBe('Space');
  });

  it('defines 10 distinct cosmetic skins for every weapon and starts with one owned per weapon', () => {
    expect(ALL_GUN_SKINS).toHaveLength(50);
    for (const skins of Object.values(GUN_SKINS)) expect(skins).toHaveLength(10);
    const save = new SaveSystem(memoryStorage());
    expect(save.get().gunSkins.owned).toHaveLength(5);
    expect(save.get().version).toBe(2);
  });

  it('migrates v1 progress and unlocks deterministic stage rewards without resetting progress', () => {
    const storage = memoryStorage();
    storage.setItem(SAVE_KEY, JSON.stringify({
      version: 1, unlockedStage: 2, selectedWeapon: 'rapid', selectedDifficulty: 'normal',
      stages: { 1: { completed: true, bestScore: 2300, bestStars: 3, bestTime: 70 } },
    }));
    const save = new SaveSystem(storage);
    expect(save.get().version).toBe(2);
    expect(save.get().stages[1].bestScore).toBe(2300);
    expect(save.get().gunSkins.owned).toContain('rapid_1');
    expect(save.get().gunSkins.owned).not.toContain('rapid_5');
  });

  it('randomizes only owned skins, avoids the last result when possible, and persists selection', () => {
    const storage = memoryStorage();
    const save = new SaveSystem(storage);
    save.unlockGunSkins(['standard_1']);
    const first = save.randomGunSkin('standard');
    const second = save.randomGunSkin('standard');
    expect(['standard_0', 'standard_1']).toContain(first);
    expect(['standard_0', 'standard_1']).toContain(second);
    expect(second).not.toBe(first);
    save.selectGunSkin('standard', second);
    save.save({ gunSkins: { ...save.get().gunSkins, autoRandom: true } });
    const reloaded = new SaveSystem(storage).get().gunSkins;
    expect(reloaded.selected.standard).toBe(second);
    expect(reloaded.autoRandom).toBe(true);
    expect(save.selectGunSkin('rapid', second).gunSkins.selected.rapid).toBeUndefined();
  });

  it('unlocks cosmetic skins and achievements from explicit campaign milestones', () => {
    const save = new SaveSystem(memoryStorage());
    save.recordStageResult({ stageNumber: 1, score: 2400, stars: 3, timeUsed: 70, remainingLives: 3, weapon: 'standard' });
    expect(save.get().gunSkins.owned).toContain('standard_1');
    expect(save.get().achievements.first_mission.unlockedAt).not.toBeNull();
    expect(save.get().achievements.survivor.unlockedAt).not.toBeNull();
    expect(save.get().achievements.sharpshooter.unlockedAt).not.toBeNull();
    expect(save.get().achievements.weapon_standard.unlockedAt).not.toBeNull();
    save.save({ selectedDifficulty: 'hard' });
    save.recordStageResult({ stageNumber: 2, score: 2600, stars: 2, timeUsed: 90, remainingLives: 2, weapon: 'cannon' });
    expect(save.get().gunSkins.owned).toContain('standard_6');
    expect(save.get().gunSkins.owned).toContain('standard_7');
    expect(save.get().achievements.boss_hunter.unlockedAt).not.toBeNull();
  });

  it('previews imported saves without overwriting until import is explicitly called', () => {
    const save = new SaveSystem(memoryStorage());
    const foreign = JSON.stringify({ ...save.get(), unlockedStage: 4, totalCampaignScore: 9000 });
    expect(save.previewImport(foreign).unlockedStage).toBe(4);
    expect(save.get().unlockedStage).toBe(1);
    expect(save.importJson(foreign).totalCampaignScore).toBe(9000);
    expect(() => save.previewImport('{broken')).toThrow();
  });

  it('persists progress, high score, stars, appearance and settings', () => {
    const st = memoryStorage();
    const s = new SaveSystem(st);
    s.updateAppearance({ uniform: '#3d4f57', helmet: 'hood' });
    s.updateSettings({ masterVolume: 0.2, touchEnabled: true });
    s.save({ selectedDifficulty: 'hard', selectedWeapon: 'rapid' });
    const rec = s.recordStageResult({ stageNumber: 1, score: 2100, stars: 3, timeUsed: 75 });
    expect(rec.newHighScore).toBe(true);
    expect(rec.newStageUnlocked).toBe(2);
    expect(s.get().unlockedStage).toBe(2);
    expect(s.get().stages[1].bestScore).toBe(2100);

    const reloaded = new SaveSystem(st);
    expect(reloaded.get().unlockedStage).toBe(2);
    expect(reloaded.get().appearance.uniform).toBe('#3d4f57');
    expect(reloaded.get().settings.masterVolume).toBe(0.2);
    expect(reloaded.get().selectedWeapon).toBe('rapid');
    expect(reloaded.get().stages[1].bestStars).toBe(3);
  });

  it('does not lock previously unlocked stages when replaying old stages', () => {
    const s = new SaveSystem(memoryStorage());
    s.recordStageResult({ stageNumber: 1, score: 1500, stars: 2, timeUsed: 80 });
    s.recordStageResult({ stageNumber: 2, score: 2000, stars: 2, timeUsed: 90 });
    expect(s.get().unlockedStage).toBe(3);
    const r = s.recordStageResult({ stageNumber: 1, score: 900, stars: 1, timeUsed: 110 });
    expect(r.newStageUnlocked).toBeNull();
    expect(s.get().unlockedStage).toBe(3);
    expect(s.get().stages[1].bestScore).toBe(1500);
  });

  it('recovers gracefully from corrupted or wrong-version save data', () => {
    const st = memoryStorage();
    st.setItem(SAVE_KEY, '{not valid json');
    const s1 = new SaveSystem(st);
    expect(s1.get().unlockedStage).toBe(1);
    st.setItem(SAVE_KEY, JSON.stringify({ version: 99, unlockedStage: 5 }));
    expect(new SaveSystem(st).get().unlockedStage).toBe(1);
    st.setItem(SAVE_KEY, JSON.stringify({ version: 1, unlockedStage: 999, appearance: { uniform: 'javascript:alert(1)' } }));
    const s3 = new SaveSystem(st);
    expect(s3.get().unlockedStage).toBe(5);
    expect(s3.get().appearance.uniform).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('reset clears data', () => {
    const st = memoryStorage();
    const s = new SaveSystem(st);
    s.recordStageResult({ stageNumber: 1, score: 1000, stars: 1, timeUsed: 90 });
    s.reset();
    expect(st.getItem(SAVE_KEY)).toBeNull();
    expect(s.get().unlockedStage).toBe(1);
  });
});

describe('WeaponSystem', () => {
  it('weapons have meaningfully different stats and ammo capacities', () => {
    const rates = WEAPON_ORDER.map((id) => WEAPONS[id].fireRate);
    const damages = WEAPON_ORDER.map((id) => WEAPONS[id].damage);
    expect(new Set(rates).size).toBe(5);
    expect(new Set(damages).size).toBe(5);
    expect(WEAPONS.spread.projectileCount).toBe(3);
    expect(WEAPONS.cannon.pierce).toBeGreaterThan(0);
    expect(WEAPONS.rapid.fireRate).toBeGreaterThan(WEAPONS.cannon.fireRate * 5);
  });

  it('fires, consumes ammo, auto-reloads, and finishes reload', () => {
    const w = new WeaponSystem('cannon');
    const r1 = w.update(0.1, true, false, false);
    expect(r1.shots.length).toBe(1);
    expect(w.ammo).toBe(7);
    for (let i = 0; i < 60; i++) w.update(0.1, true, false, false);
    expect(w.reloading).toBe(true);
    const r2 = w.update(2, false, false, false);
    expect(r2.finishedReload).toBe(true);
    expect(w.ammo).toBe(WEAPONS.cannon.maxAmmo);
  });

  it('each weapon special produces distinct behavior', () => {
    const std = new WeaponSystem('standard');
    expect(std.update(0.1, false, false, true).shots[0].pierce).toBe(4);
    const spread = new WeaponSystem('spread');
    expect(spread.update(0.1, false, false, true).shots.length).toBe(7);
    const cannon = new WeaponSystem('cannon');
    expect(cannon.update(0.1, false, false, true).shots[0].splashRadius).toBe(95);
    const rapid = new WeaponSystem('rapid');
    expect(rapid.update(0.1, false, false, true).surgeActive).toBe(true);
    const precision = new WeaponSystem('precision');
    expect(precision.update(0.1, false, false, true).railBeam).not.toBeNull();
  });
});

describe('ScoreSystem, LifeSystem, DifficultySystem', () => {
  it('prevents infinite score farming from the same enemy/pickup', () => {
    const sc = new ScoreSystem(DIFFICULTIES.normal);
    expect(sc.enemyKill(100, 7)).toBe(100);
    expect(sc.enemyKill(100, 7)).toBe(0);
    expect(sc.pickup('score', 'p1')).toBe(180);
    expect(sc.pickup('score', 'p1')).toBe(0);
    expect(sc.objective(250, 'o1')).toBe(250);
    expect(sc.objective(250, 'o1')).toBe(0);
  });

  it('applies difficulty multipliers to score and star thresholds', () => {
    const easy = new ScoreSystem(DIFFICULTIES.easy);
    const hard = new ScoreSystem(DIFFICULTIES.hard);
    expect(hard.enemyKill(100, 1)).toBeGreaterThan(easy.enemyKill(100, 1));
    expect(DifficultySystem.starThresholds([1000, 2000], 'hard')[0]).toBeGreaterThan(
      DifficultySystem.starThresholds([1000, 2000], 'easy')[0],
    );
    expect(DifficultySystem.calculateStars(2100, [1000, 2000])).toBe(3);
    expect(DifficultySystem.calculateStars(1200, [1000, 2000])).toBe(2);
    expect(DifficultySystem.calculateStars(500, [1000, 2000])).toBe(1);
  });

  it('awards time, condition and lives bonuses into the final score', () => {
    const sc = new ScoreSystem(DIFFICULTIES.normal);
    sc.enemyKill(100, 1);
    const b = sc.finalBonuses({ timeUsed: 60, parTime: 110, hpRatio: 0.8, lives: 2 });
    expect(b.time).toBe(300);
    expect(b.condition).toBe(400);
    expect(b.lives).toBe(500);
    expect(b.total).toBe(1200);
    expect(sc.score).toBe(100 + b.total);
  });

  it('gives exactly 3 lives and reports game over after third death', () => {
    const l = new LifeSystem();
    expect(l.lives).toBe(3);
    expect(l.loseLife()).toBe('respawn');
    expect(l.loseLife()).toBe('respawn');
    expect(l.loseLife()).toBe('gameOver');
    expect(l.livesUsed).toBe(3);
  });
});

describe('Stage and enemy data integrity', () => {
  it('defines exactly 5 unique stages with reachable objectives', () => {
    expect(STAGES.length).toBe(5);
    expect(new Set(STAGES.map((s) => s.name)).size).toBe(5);
    expect(new Set(STAGES.map((s) => s.backgroundStyle)).size).toBe(5);
    for (const s of STAGES) {
      expect(s.platforms[0].y).toBe(s.groundY);
      expect(s.platforms[0].w).toBe(s.width);
      expect(s.width).toBeGreaterThan(960); // must exceed logical canvas width for side-scrolling
      expect(s.exitX).toBeLessThan(s.width);
      expect(s.spawnX).toBeGreaterThan(0);
      const killCount = s.enemies.filter((e) => !e.boss).length;
      const bossCount = s.enemies.filter((e) => e.boss).length;
      for (const o of s.objectives) {
        if (o.type === 'eliminate') expect(killCount).toBeGreaterThanOrEqual(o.target);
        if (o.type === 'destroy') expect(s.targets.length).toBeGreaterThanOrEqual(o.target);
        if (o.type === 'boss') expect(bossCount).toBeGreaterThanOrEqual(o.target);
      }
    }
  });

  it('has 7 distinct enemy types including 2 mini bosses and 1 main boss', () => {
    expect(Object.keys(ENEMIES).length).toBe(8);
    expect(Object.values(ENEMIES).filter((e) => e.isBoss).length).toBe(3);
    expect(ENEMIES.boss_vex.hp).toBeGreaterThan(ENEMIES.miniboss_warden.hp);
    expect(ENEMIES.fast.speed).toBeGreaterThan(ENEMIES.heavy.speed);
    expect(DIFFICULTIES.easy.enemyDamage).toBeLessThan(DIFFICULTIES.hard.enemyDamage);
  });
});
