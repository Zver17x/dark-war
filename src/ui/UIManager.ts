import type { GameOverData, HudState, ScreenId, StageResultData } from '../game/types';
import { gameBridge } from '../game/managers/GameBridge';
import { createCampaignScreen } from './screens/CampaignScreen';
import { createCharacterScreen } from './screens/CharacterScreen';
import { createDifficultyScreen } from './screens/DifficultyScreen';
import { createGameOverScreen } from './screens/GameOverScreen';
import { createMainMenuScreen } from './screens/MainMenuScreen';
import { createPauseMenuScreen } from './screens/PauseMenuScreen';
import { createResultScreen } from './screens/ResultScreen';
import { createSettingsScreen } from './screens/SettingsScreen';
import { createWeaponScreen } from './screens/WeaponScreen';
import { createGunSkinScreen } from './screens/GunSkinScreen';
import { createAchievementScreen } from './screens/AchievementScreen';
import { createBriefingScreen } from './screens/BriefingScreen';
import { createTutorialScreen } from './screens/TutorialScreen';
import { button, el, type ScreenView, type UIContext } from './UIContext';
import type { HUD } from './HUD';
import type { TouchControls } from './TouchControls';

export interface UIManagerHooks {
  startGameScene: (stageNumber: number) => void;
  pauseGame: () => void;
  resumeGame: () => void;
  stopGameScene: () => void;
}

export class UIManager {
  private ctx: UIContext;
  private root: HTMLElement;
  private hud: HUD;
  private touch: TouchControls;
  private hooks: UIManagerHooks;
  private current: ScreenView | null = null;
  private currentId: ScreenId | null = null;
  private modalLayer: HTMLElement;
  private toastLayer: HTMLElement;
  private toastTimer = 0;

  constructor(root: HTMLElement, ctx: UIContext, hud: HUD, touch: TouchControls, hooks: UIManagerHooks) {
    this.root = root;
    this.ctx = ctx;
    this.hud = hud;
    this.touch = touch;
    this.hooks = hooks;
    this.modalLayer = el('div');
    this.modalLayer.id = 'modal-layer';
    this.toastLayer = el('div', 'hud-toast');
    this.toastLayer.style.zIndex = '60';
    this.toastLayer.style.top = '12%';
    root.append(this.hud.el, this.touch.el, this.touch.rotateNotice, this.toastLayer, this.modalLayer);
    this.wireBridge();
  }

  private wireBridge(): void {
    gameBridge.callbacks = {
      onHud: (hud: HudState) => this.hud.update(hud),
      onToast: (msg: string) => this.hud.showToast(msg),
      onPause: () => {
        if (this.currentId === 'game') this.go('pause');
      },
      onResult: (result: StageResultData) => {
        this.ctx.state.lastResult = result;
        this.ctx.state.pendingStage = result.newStageUnlocked ?? result.stageNumber;
        this.go('result');
      },
      onGameOver: (data: GameOverData) => {
        this.ctx.state.lastGameOver = data;
        this.go('gameOver');
      },
    };
  }

  private build(screen: ScreenId): ScreenView {
    switch (screen) {
      case 'mainMenu': return createMainMenuScreen(this.ctx);
      case 'campaign': return createCampaignScreen(this.ctx);
      case 'difficulty': return createDifficultyScreen(this.ctx);
      case 'customize': return createCharacterScreen(this.ctx);
      case 'weapon': return createWeaponScreen(this.ctx);
      case 'gunSkins': return createGunSkinScreen(this.ctx);
      case 'achievements': return createAchievementScreen(this.ctx);
      case 'briefing': return createBriefingScreen(this.ctx);
      case 'tutorial': return createTutorialScreen(this.ctx);
      case 'settings': return createSettingsScreen(this.ctx);
      case 'pause': return createPauseMenuScreen(this.ctx);
      case 'gameOver': return createGameOverScreen(this.ctx);
      case 'result': return createResultScreen(this.ctx);
      case 'game':
      case 'credits':
        return { el: el('div', 'screen') };
    }
  }

  go(screen: ScreenId): void {
    if (this.currentId !== screen && screen !== 'game' && screen !== 'pause') {
      this.ctx.state.previousScreen = this.currentId ?? 'mainMenu';
    }
    this.ctx.state.screen = screen;
    this.current?.dispose?.();
    this.current?.el.remove();
    this.current = null;
    const settingsFromPause = screen === 'settings' && this.currentId === 'pause';
    this.currentId = screen;

    const inGame = screen === 'game' || screen === 'pause';
    this.hud.setActive(inGame);
    this.touch.setActive(screen === 'game' && this.ctx.save.get().settings.touchEnabled);

    if (screen === 'game') {
      this.hooks.resumeGame();
      this.ctx.input.setEnabled(true);
      return;
    }
    if (screen === 'pause') {
      this.hooks.pauseGame();
      this.ctx.input.setEnabled(false);
    } else {
      this.ctx.input.setEnabled(false);
      if (screen !== 'gameOver' && screen !== 'result' && !settingsFromPause) this.hooks.stopGameScene();
    }

    const next = this.build(screen);
    this.current = next;
    this.root.appendChild(next.el);
    requestAnimationFrame(() => next.el.classList.add('active'));
  }

  startStage(stageNumber: number): void {
    this.ctx.state.pendingStage = stageNumber;
    this.ctx.state.selectedStage = stageNumber;
    this.hud.setActive(true);
    this.touch.setActive(this.ctx.save.get().settings.touchEnabled);
    this.hooks.startGameScene(stageNumber);
    this.current?.dispose?.();
    this.current?.el.remove();
    this.current = null;
    this.currentId = 'game';
    this.ctx.state.screen = 'game';
    this.ctx.input.setEnabled(true);
  }

  modal(options: {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    onConfirm?: () => void;
    danger?: boolean;
  }): void {
    this.modalLayer.innerHTML = '';
    const box = el('div', 'panel');
    box.style.width = 'min(440px, 90vw)';
    box.innerHTML = `
      <h2 class="panel-title" style="${options.danger ? 'color:var(--red)' : ''}">${options.title}</h2>
      <div class="muted" style="margin-bottom:18px">${options.message}</div>
    `;
    const row = el('div', 'row between');
    const cancel = button(options.cancelLabel ?? 'ยกเลิก', 'btn small');
    cancel.onclick = () => {
      this.ctx.audio.play('ui');
      this.modalLayer.classList.remove('active');
    };
    const confirm = button(options.confirmLabel ?? 'ยืนยัน', `btn small ${options.danger ? 'danger' : 'primary'}`);
    confirm.onclick = () => {
      this.ctx.audio.play('uiConfirm');
      this.modalLayer.classList.remove('active');
      options.onConfirm?.();
    };
    row.append(cancel, confirm);
    box.appendChild(row);
    this.modalLayer.appendChild(box);
    this.modalLayer.classList.add('active');
  }

  toast(message: string): void {
    this.toastLayer.textContent = message;
    this.toastLayer.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastLayer.classList.remove('show'), 2300);
  }
}
