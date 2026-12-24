import type { AppearanceConfig, KeyBindings, SaveData, SettingsData } from '../types';

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  left: 'KeyA',
  right: 'KeyD',
  up: 'KeyW',
  down: 'KeyS',
  jump: 'Space',
  dodge: 'ShiftLeft',
  reload: 'KeyR',
  special: 'KeyE',
  pause: 'Escape',
};

export const DEFAULT_APPEARANCE: AppearanceConfig = {
  uniform: '#4d6246',
  accent: '#c47d3a',
  skin: '#d6a47c',
  hair: '#2e241e',
  helmet: 'helmet',
  hairStyle: 'short',
  accessory: 'scarf',
};

export const DEFAULT_SETTINGS: SettingsData = {
  masterVolume: 0.75,
  musicVolume: 0.55,
  sfxVolume: 0.8,
  graphics: 'high',
  scaling: 'fit',
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
  touchEnabled: false,
  touchOpacity: 0.75,
  touchSize: 1,
  screenShake: true,
};

export function createDefaultSave(): SaveData {
  return {
    version: 2,
    unlockedStage: 1,
    selectedDifficulty: 'normal',
    selectedWeapon: 'standard',
    lastPlayedStage: 1,
    appearance: { ...DEFAULT_APPEARANCE },
    settings: {
      ...DEFAULT_SETTINGS,
      keyBindings: { ...DEFAULT_KEY_BINDINGS },
    },
    stages: {},
    totalCampaignScore: 0,
    gunSkins: {
      owned: ['standard_0', 'spread_0', 'cannon_0', 'rapid_0', 'precision_0'],
      selected: {},
      lastRandom: {},
      autoRandom: false,
    },
    tutorialCompleted: false,
    achievements: {},
  };
}
