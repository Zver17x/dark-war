import type { AppearanceConfig, DifficultyId, GameOverData, HudState, SettingsData, StageResultData, WeaponId } from '../types';
import type { InputManager } from './InputManager';
import type { AudioManager } from './AudioManager';
import type { SaveSystem } from '../systems/SaveSystem';

export interface SessionConfig {
  stageNumber: number;
  difficulty: DifficultyId;
  weapon: WeaponId;
  gunSkin: string;
  appearance: AppearanceConfig;
  settings: SettingsData;
}

export interface GameUICallbacks {
  onHud: (hud: HudState) => void;
  onToast: (message: string) => void;
  onPause: () => void;
  onResult: (result: StageResultData) => void;
  onGameOver: (data: GameOverData) => void;
}

class GameBridgeImpl {
  input: InputManager | null = null;
  audio: AudioManager | null = null;
  save: SaveSystem | null = null;
  callbacks: GameUICallbacks | null = null;
  session: SessionConfig | null = null;
  hud: HudState | null = null;
}

export const gameBridge = new GameBridgeImpl();
