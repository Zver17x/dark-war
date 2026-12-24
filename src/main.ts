import Phaser from 'phaser';
import './styles/main.css';
import { GAME_HEIGHT, GAME_WIDTH, SAVE_KEY, SCENE_KEYS } from './game/config/constants';
import { BootScene } from './game/scenes/BootScene';
import { PreloadScene } from './game/scenes/PreloadScene';
import { MenuBackdropScene } from './game/scenes/MenuBackdropScene';
import { GameScene } from './game/scenes/GameScene';
import { SaveSystem } from './game/systems/SaveSystem';
import { AudioManager } from './game/managers/AudioManager';
import { InputManager } from './game/managers/InputManager';
import { gameBridge, type SessionConfig } from './game/managers/GameBridge';
import type { AppState, ScreenId } from './game/types';
import { HUD } from './ui/HUD';
import { TouchControls } from './ui/TouchControls';
import { UIManager } from './ui/UIManager';
import type { UIContext } from './ui/UIContext';

export interface GameApp {
  phaser: Phaser.Game;
  save: SaveSystem;
  audio: AudioManager;
  input: InputManager;
  ui: UIManager;
}

declare global {
  interface Window {
    __DARK_WAR__?: GameApp & { getScene: () => GameScene | null };
  }
}

const save = new SaveSystem();
// Auto-enable virtual controls on first launch of a touch-capable device.
let hasExistingSave = false;
try {
  hasExistingSave = Boolean(localStorage.getItem(SAVE_KEY));
} catch {
  // Storage blocked: keep defaults without crashing boot.
}
if (('ontouchstart' in window || navigator.maxTouchPoints > 0) && !hasExistingSave) {
  save.updateSettings({ touchEnabled: true });
}
const settings = save.get().settings;
const audio = new AudioManager(settings);
const input = new InputManager();
input.setBindings(settings.keyBindings);

gameBridge.save = save;
gameBridge.audio = audio;
gameBridge.input = input;

const uiRoot = document.getElementById('ui-root')!;
const hud = new HUD();
const touch = new TouchControls(input, settings);
const state: AppState = {
  screen: 'mainMenu',
  previousScreen: 'mainMenu',
  difficulty: save.get().selectedDifficulty,
  selectedStage: save.get().lastPlayedStage,
  selectedWeapon: save.get().selectedWeapon,
  pendingStage: 1,
  lastResult: null,
  lastGameOver: null,
};

const scaleMode = settings.scaling === 'fill' ? Phaser.Scale.RESIZE : Phaser.Scale.FIT;
const phaser = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-root',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#0a0d0b',
  pixelArt: true,
  roundPixels: true,
  antialias: false,
  scale: {
    mode: scaleMode,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 1150 },
      debug: false,
    },
  },
  scene: [BootScene, PreloadScene, MenuBackdropScene, GameScene],
});

function startGameScene(stageNumber: number): void {
  const s = save.get();
  const session: SessionConfig = {
    stageNumber,
    difficulty: s.selectedDifficulty,
    weapon: s.selectedWeapon,
    appearance: { ...s.appearance },
    settings: { ...s.settings },
  };
  gameBridge.session = session;
  audio.setWeapon(session.weapon);
  if (phaser.scene.isActive(SCENE_KEYS.BACKDROP)) phaser.scene.stop(SCENE_KEYS.BACKDROP);
  if (phaser.scene.isActive(SCENE_KEYS.GAME) || phaser.scene.isPaused(SCENE_KEYS.GAME)) {
    phaser.scene.stop(SCENE_KEYS.GAME);
  }
  phaser.scene.start(SCENE_KEYS.GAME, session);
  audio.playTrack('gameplay');
}

function pauseGame(): void {
  if (phaser.scene.isActive(SCENE_KEYS.GAME)) phaser.scene.pause(SCENE_KEYS.GAME);
}

function resumeGame(): void {
  if (phaser.scene.isPaused(SCENE_KEYS.GAME)) phaser.scene.resume(SCENE_KEYS.GAME);
}

function stopGameScene(): void {
  if (phaser.scene.isActive(SCENE_KEYS.GAME) || phaser.scene.isPaused(SCENE_KEYS.GAME)) {
    phaser.scene.stop(SCENE_KEYS.GAME);
  }
  if (!phaser.scene.isActive(SCENE_KEYS.BACKDROP)) {
    phaser.scene.start(SCENE_KEYS.BACKDROP);
  }
  audio.playTrack('menu');
}

const ctx: UIContext = {
  save,
  audio,
  input,
  state,
  go: (screen: ScreenId) => ui.go(screen),
  startStage: (stageNumber: number) => ui.startStage(stageNumber),
  modal: (o) => ui.modal(o),
  toast: (m) => ui.toast(m),
  refresh: () => {
    state.difficulty = save.get().selectedDifficulty;
    state.selectedWeapon = save.get().selectedWeapon;
    ui.go(state.screen);
  },
  applySettings: () => {
    const s = save.get().settings;
    touch.applySettings(s);
    const mode = s.scaling === 'fill' ? Phaser.Scale.RESIZE : Phaser.Scale.FIT;
    if (phaser.scale.scaleMode !== mode) {
      phaser.scale.scaleMode = mode;
      phaser.scale.refresh();
    }
  },
};

const ui = new UIManager(uiRoot, ctx, hud, touch, { startGameScene, pauseGame, resumeGame, stopGameScene });
ui.go('mainMenu');

phaser.events.once(Phaser.Core.Events.READY, () => {
  const canvas = phaser.canvas;
  if (canvas) input.attach(canvas);
});

// Audio requires a user gesture; unlock on first interaction and start menu music.
let musicStarted = false;
const unlockAudio = () => {
  audio.unlock();
  if (!musicStarted && state.screen !== 'game') {
    musicStarted = true;
    audio.playTrack('menu');
  }
};
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('keydown', unlockAudio);

window.__DARK_WAR__ = {
  phaser,
  save,
  audio,
  input,
  ui,
  getScene: () => {
    const s = phaser.scene.getScene(SCENE_KEYS.GAME);
    return s && (phaser.scene.isActive(SCENE_KEYS.GAME) || phaser.scene.isPaused(SCENE_KEYS.GAME)) ? (s as GameScene) : null;
  },
};
