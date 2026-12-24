import { SAVE_KEY, SAVE_VERSION, TOTAL_STAGES } from '../config/constants';
import { createDefaultSave, DEFAULT_APPEARANCE, DEFAULT_KEY_BINDINGS, DEFAULT_SETTINGS } from '../data/defaults';
import type { AppearanceConfig, DifficultyId, SaveData, SettingsData, StageRecord, WeaponId } from '../types';

const DIFFICULTIES: DifficultyId[] = ['easy', 'normal', 'hard'];
const WEAPONS: WeaponId[] = ['standard', 'spread', 'cannon', 'rapid', 'precision'];
const HEX = /^#[0-9a-f]{6}$/i;

function clamp01(n: unknown, fallback: number): number {
  return typeof n === 'number' && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
}

function sanitizeAppearance(raw: unknown): AppearanceConfig {
  const a = (raw && typeof raw === 'object' ? raw : {}) as Partial<AppearanceConfig>;
  const color = (v: unknown, fb: string) => (typeof v === 'string' && HEX.test(v) ? v : fb);
  return {
    uniform: color(a.uniform, DEFAULT_APPEARANCE.uniform),
    accent: color(a.accent, DEFAULT_APPEARANCE.accent),
    skin: color(a.skin, DEFAULT_APPEARANCE.skin),
    hair: color(a.hair, DEFAULT_APPEARANCE.hair),
    helmet: ['none', 'cap', 'helmet', 'hood'].includes(String(a.helmet))
      ? (a.helmet as AppearanceConfig['helmet'])
      : DEFAULT_APPEARANCE.helmet,
    hairStyle: ['short', 'spiked', 'buzz'].includes(String(a.hairStyle))
      ? (a.hairStyle as AppearanceConfig['hairStyle'])
      : DEFAULT_APPEARANCE.hairStyle,
    accessory: ['none', 'scarf', 'visor', 'badge'].includes(String(a.accessory))
      ? (a.accessory as AppearanceConfig['accessory'])
      : DEFAULT_APPEARANCE.accessory,
  };
}

function sanitizeSettings(raw: unknown): SettingsData {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<SettingsData>;
  const kb = (s.keyBindings && typeof s.keyBindings === 'object' ? s.keyBindings : {}) as Partial<SettingsData['keyBindings']>;
  const keyBindings = { ...DEFAULT_KEY_BINDINGS };
  for (const key of Object.keys(DEFAULT_KEY_BINDINGS) as (keyof typeof DEFAULT_KEY_BINDINGS)[]) {
    if (typeof kb[key] === 'string' && kb[key]!.length > 0 && kb[key]!.length < 30) {
      keyBindings[key] = kb[key]!;
    }
  }
  return {
    masterVolume: clamp01(s.masterVolume, DEFAULT_SETTINGS.masterVolume),
    musicVolume: clamp01(s.musicVolume, DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp01(s.sfxVolume, DEFAULT_SETTINGS.sfxVolume),
    graphics: ['low', 'medium', 'high'].includes(String(s.graphics))
      ? (s.graphics as SettingsData['graphics'])
      : DEFAULT_SETTINGS.graphics,
    scaling: ['fit', 'fill', 'crisp'].includes(String(s.scaling))
      ? (s.scaling as SettingsData['scaling'])
      : DEFAULT_SETTINGS.scaling,
    keyBindings,
    touchEnabled: typeof s.touchEnabled === 'boolean' ? s.touchEnabled : DEFAULT_SETTINGS.touchEnabled,
    touchOpacity: clamp01(s.touchOpacity, DEFAULT_SETTINGS.touchOpacity),
    touchSize: typeof s.touchSize === 'number' && Number.isFinite(s.touchSize)
      ? Math.min(1.4, Math.max(0.75, s.touchSize))
      : DEFAULT_SETTINGS.touchSize,
    screenShake: typeof s.screenShake === 'boolean' ? s.screenShake : DEFAULT_SETTINGS.screenShake,
  };
}

function sanitizeSave(raw: unknown): SaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<SaveData>;
  if (r.version !== SAVE_VERSION) return base;

  const unlocked = typeof r.unlockedStage === 'number' && Number.isFinite(r.unlockedStage)
    ? Math.min(TOTAL_STAGES, Math.max(1, Math.floor(r.unlockedStage)))
    : 1;
  const stages: Record<number, StageRecord> = {};
  if (r.stages && typeof r.stages === 'object') {
    for (let i = 1; i <= TOTAL_STAGES; i++) {
      const rec = (r.stages as Record<string, unknown>)[String(i)];
      if (!rec || typeof rec !== 'object') continue;
      const s = rec as Partial<StageRecord>;
      stages[i] = {
        completed: Boolean(s.completed),
        bestScore: typeof s.bestScore === 'number' && Number.isFinite(s.bestScore) ? Math.max(0, Math.floor(s.bestScore)) : 0,
        bestStars: typeof s.bestStars === 'number' && Number.isFinite(s.bestStars) ? Math.min(3, Math.max(0, Math.floor(s.bestStars))) : 0,
        bestTime: typeof s.bestTime === 'number' && Number.isFinite(s.bestTime) ? Math.max(0, s.bestTime) : null,
      };
    }
  }
  return {
    version: SAVE_VERSION,
    unlockedStage: Math.max(unlocked, Object.values(stages).some((s) => s.completed) ? 2 : 1),
    selectedDifficulty: DIFFICULTIES.includes(r.selectedDifficulty as DifficultyId)
      ? (r.selectedDifficulty as DifficultyId)
      : base.selectedDifficulty,
    selectedWeapon: WEAPONS.includes(r.selectedWeapon as WeaponId)
      ? (r.selectedWeapon as WeaponId)
      : base.selectedWeapon,
    lastPlayedStage: typeof r.lastPlayedStage === 'number' && Number.isFinite(r.lastPlayedStage)
      ? Math.min(unlocked, Math.max(1, Math.floor(r.lastPlayedStage)))
      : 1,
    appearance: sanitizeAppearance(r.appearance),
    settings: sanitizeSettings(r.settings),
    stages,
    totalCampaignScore: typeof r.totalCampaignScore === 'number' && Number.isFinite(r.totalCampaignScore)
      ? Math.max(0, Math.floor(r.totalCampaignScore))
      : 0,
  };
}

export class SaveSystem {
  private data: SaveData;
  private storage: Storage | null;

  constructor(storage?: Storage | null) {
    this.storage = storage === undefined ? this.safeStorage() : storage;
    this.data = this.load();
  }

  private safeStorage(): Storage | null {
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  load(): SaveData {
    if (!this.storage) return createDefaultSave();
    try {
      const text = this.storage.getItem(SAVE_KEY);
      if (!text) return createDefaultSave();
      const parsed: unknown = JSON.parse(text);
      this.data = sanitizeSave(parsed);
      return this.data;
    } catch {
      this.data = createDefaultSave();
      return this.data;
    }
  }

  get(): SaveData {
    return this.data;
  }

  save(patch?: Partial<SaveData>): SaveData {
    if (patch) {
      this.data = {
        ...this.data,
        ...patch,
        version: SAVE_VERSION,
      };
    }
    if (this.storage) {
      try {
        this.storage.setItem(SAVE_KEY, JSON.stringify(this.data));
      } catch {
        // Storage full or blocked: keep in-memory state so gameplay continues.
      }
    }
    return this.data;
  }

  updateAppearance(patch: Partial<AppearanceConfig>): SaveData {
    return this.save({ appearance: sanitizeAppearance({ ...this.data.appearance, ...patch }) });
  }

  updateSettings(patch: Partial<SettingsData>): SaveData {
    return this.save({ settings: sanitizeSettings({ ...this.data.settings, ...patch }) });
  }

  recordStageResult(params: {
    stageNumber: number;
    score: number;
    stars: number;
    timeUsed: number;
  }): { newHighScore: boolean; newStageUnlocked: number | null } {
    const { stageNumber, score, stars, timeUsed } = params;
    const prev = this.data.stages[stageNumber] ?? { completed: false, bestScore: 0, bestStars: 0, bestTime: null };
    const newHighScore = score > prev.bestScore;
    const next: StageRecord = {
      completed: true,
      bestScore: Math.max(prev.bestScore, score),
      bestStars: Math.max(prev.bestStars, stars),
      bestTime: prev.bestTime === null ? timeUsed : Math.min(prev.bestTime, timeUsed),
    };
    const stages = { ...this.data.stages, [stageNumber]: next };
    const newStageUnlocked = stageNumber >= this.data.unlockedStage && stageNumber < TOTAL_STAGES
      ? stageNumber + 1
      : null;
    const unlockedStage = newStageUnlocked ?? this.data.unlockedStage;
    const totalCampaignScore = Object.values(stages).reduce((sum, s) => sum + s.bestScore, 0);
    this.save({ stages, unlockedStage, totalCampaignScore, lastPlayedStage: Math.min(TOTAL_STAGES, stageNumber + 1) });
    return { newHighScore, newStageUnlocked };
  }

  reset(): SaveData {
    this.data = createDefaultSave();
    if (this.storage) {
      try {
        this.storage.removeItem(SAVE_KEY);
      } catch {
        // ignore
      }
    }
    return this.data;
  }
}
