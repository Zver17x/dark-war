import Phaser from 'phaser';
import { SCENE_KEYS } from '../config/constants';
import { PixelArtFactory, registerCharacterAnimations } from '../assets/PixelArtFactory';
import { gameBridge } from '../managers/GameBridge';
import type { EnemyKind } from '../types';

const ENEMY_KINDS: EnemyKind[] = [
  'basic', 'fast', 'heavy', 'special', 'elite',
  'miniboss_warden', 'miniboss_stalker', 'boss_vex',
];

export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.PRELOAD);
  }

  create(): void {
    const appearance = gameBridge.save?.get().appearance;
    if (appearance) {
      PixelArtFactory.generateAll(this, appearance);
      registerCharacterAnimations(this, 'player');
      for (const kind of ENEMY_KINDS) {
        registerCharacterAnimations(this, `enemy_${kind}`);
      }
    }
    this.scene.start(SCENE_KEYS.BACKDROP);
  }
}
