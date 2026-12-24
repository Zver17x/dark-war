export type DifficultyId = 'easy' | 'normal' | 'hard';

export type WeaponId = 'standard' | 'spread' | 'cannon' | 'rapid' | 'precision';

export type SkinRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export type SkinPattern = 'camo' | 'digital' | 'stripes' | 'metal' | 'carbon' | 'glow' | 'hazard' | 'event';

export interface GunSkinRecord {
  owned: string[];
  selected: Partial<Record<WeaponId, string>>;
  lastRandom: Partial<Record<WeaponId, string>>;
  autoRandom: boolean;
}

export interface AchievementRecord {
  unlockedAt: string | null;
  progress: number;
}

export type EnemyKind =
  | 'basic'
  | 'fast'
  | 'heavy'
  | 'special'
  | 'elite'
  | 'miniboss_warden'
  | 'miniboss_stalker'
  | 'boss_vex';

export type ScreenId =
  | 'mainMenu'
  | 'campaign'
  | 'difficulty'
  | 'customize'
  | 'weapon'
  | 'gunSkins'
  | 'achievements'
  | 'tutorial'
  | 'briefing'
  | 'settings'
  | 'game'
  | 'pause'
  | 'gameOver'
  | 'result'
  | 'credits';

export interface AppearanceConfig {
  uniform: string;
  accent: string;
  skin: string;
  hair: string;
  helmet: 'none' | 'cap' | 'helmet' | 'hood';
  hairStyle: 'short' | 'spiked' | 'buzz';
  accessory: 'none' | 'scarf' | 'visor' | 'badge';
}

export interface KeyBindings {
  left: string;
  right: string;
  up: string;
  down: string;
  jump: string;
  dodge: string;
  reload: string;
  special: string;
  pause: string;
}

export interface SettingsData {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  graphics: 'low' | 'medium' | 'high';
  scaling: 'fit' | 'fill' | 'crisp';
  keyBindings: KeyBindings;
  touchEnabled: boolean;
  touchOpacity: number;
  touchSize: number;
  screenShake: boolean;
}

export interface StageRecord {
  completed: boolean;
  bestScore: number;
  bestStars: number;
  bestTime: number | null;
}

export interface SaveData {
  version: number;
  unlockedStage: number;
  selectedDifficulty: DifficultyId;
  selectedWeapon: WeaponId;
  lastPlayedStage: number;
  appearance: AppearanceConfig;
  settings: SettingsData;
  stages: Record<number, StageRecord>;
  totalCampaignScore: number;
  gunSkins: GunSkinRecord;
  tutorialCompleted: boolean;
  achievements: Record<string, AchievementRecord>;
}

export interface StageObjective {
  type: 'eliminate' | 'destroy' | 'boss' | 'reach';
  label: string;
  target: number;
}

export interface HudState {
  hp: number;
  maxHp: number;
  lives: number;
  score: number;
  stageName: string;
  stageNumber: number;
  weaponName: string;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  reloadProgress: number;
  specialCharge: number;
  specialReady: boolean;
  dodgeReady: boolean;
  objectiveText: string;
  objectiveProgress: string;
  objectiveMarker: { label: string; direction: 'left' | 'right' | 'here'; distance: number; completed: boolean } | null;
  timeUsed: number;
  boss: { name: string; hp: number; maxHp: number; phase: number } | null;
}

export interface StageResultData {
  stageNumber: number;
  stageName: string;
  difficulty: DifficultyId;
  score: number;
  timeUsed: number;
  enemiesDefeated: number;
  damageReceived: number;
  remainingLives: number;
  stars: number;
  starThresholds: [number, number];
  newHighScore: boolean;
  newStageUnlocked: number | null;
  isCampaignComplete: boolean;
}

export interface GameOverData {
  stageNumber: number;
  score: number;
  livesUsed: number;
  enemiesDefeated: number;
}

export interface AppState {
  screen: ScreenId;
  previousScreen: ScreenId;
  difficulty: DifficultyId;
  selectedStage: number;
  selectedWeapon: WeaponId;
  pendingStage: number;
  lastResult: StageResultData | null;
  lastGameOver: GameOverData | null;
}
