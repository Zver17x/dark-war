import Phaser from 'phaser';
import { SCENE_KEYS } from '../config/constants';

export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE_KEYS.BOOT);
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#0a0d0b');
    this.scene.start(SCENE_KEYS.PRELOAD);
  }
}
