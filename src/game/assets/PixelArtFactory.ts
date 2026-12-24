import Phaser from 'phaser';
import type { AppearanceConfig, EnemyKind, WeaponId } from '../types';
import { STAGES } from '../data/stages';
import { WEAPON_ORDER } from '../data/weapons';
import { skinForWeapon } from '../data/gunSkins';
import {
  drawCharacterFrame,
  drawWeapon,
  enemySpec,
  FRAME_COUNTS,
  hexToNum,
  numToHex,
  playerSpec,
  px,
  shade,
  type AnimState,
  type CharacterSpec,
} from './PixelArt';

const STATES = Object.keys(FRAME_COUNTS) as AnimState[];

function makeTexture(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
  force = false,
): void {
  if (scene.textures.exists(key)) {
    if (!force) return;
    scene.textures.remove(key);
  }
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
  draw(ctx);
  tex.refresh();
}

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function generateCharacterTextures(
  scene: Phaser.Scene,
  prefix: string,
  spec: CharacterSpec,
  force = false,
): Record<AnimState, string[]> {
  const frames = {} as Record<AnimState, string[]>;
  const W = spec.scaleW + 10;
  const H = spec.scaleH + 2;
  for (const state of STATES) {
    frames[state] = [];
    for (let f = 0; f < FRAME_COUNTS[state]; f++) {
      const key = `${prefix}_${state}_${f}`;
      makeTexture(scene, key, W, H, (ctx) => {
        drawCharacterFrame(ctx, spec, state, f, W / 2, H - 1);
      }, force);
      frames[state].push(key);
    }
  }
  return frames;
}

export function generatePlayerTextures(
  scene: Phaser.Scene,
  appearance: AppearanceConfig,
  force = false,
): Record<AnimState, string[]> {
  return generateCharacterTextures(scene, 'player', playerSpec(appearance), force);
}

export function registerCharacterAnimations(scene: Phaser.Scene, prefix: string): void {
  createAnimationManager(scene, prefix, {
    idle: [`${prefix}_idle_0`, `${prefix}_idle_1`],
    run: Array.from({ length: 6 }, (_, i) => `${prefix}_run_${i}`),
    jump: [`${prefix}_jump_0`],
    fall: [`${prefix}_fall_0`],
    aim: [`${prefix}_aim_0`],
    shoot: [`${prefix}_shoot_0`, `${prefix}_shoot_1`],
    reload: [`${prefix}_reload_0`, `${prefix}_reload_1`, `${prefix}_reload_2`],
    dodge: [`${prefix}_dodge_0`],
    hurt: [`${prefix}_hurt_0`],
    death: [`${prefix}_death_0`, `${prefix}_death_1`, `${prefix}_death_2`],
  });
}

export function createAnimationManager(scene: Phaser.Scene, prefix: string, frames: Record<AnimState, string[]>): void {
  const specs: { state: AnimState; rate: number; repeat: number }[] = [
    { state: 'idle', rate: 3, repeat: -1 },
    { state: 'run', rate: 11, repeat: -1 },
    { state: 'jump', rate: 1, repeat: 0 },
    { state: 'fall', rate: 1, repeat: 0 },
    { state: 'aim', rate: 1, repeat: 0 },
    { state: 'shoot', rate: 10, repeat: 0 },
    { state: 'reload', rate: 5, repeat: 0 },
    { state: 'dodge', rate: 1, repeat: 0 },
    { state: 'hurt', rate: 1, repeat: 0 },
    { state: 'death', rate: 5, repeat: 0 },
  ];
  for (const { state, rate, repeat } of specs) {
    const key = `${prefix}_${state}`;
    if (scene.anims.exists(key)) scene.anims.remove(key);
    scene.anims.create({
      key,
      frames: frames[state].map((frame) => ({ key: frame })),
      frameRate: rate,
      repeat,
    });
  }
}

function generateWeaponsAndProjectiles(scene: Phaser.Scene): void {
  for (const id of WEAPON_ORDER) {
    makeTexture(scene, `gun_${id}`, 30, 12, (ctx) => drawWeapon(ctx, id));
    const colors: Record<WeaponId, [number, number]> = {
      standard: [0xe6b455, 0xfff0b8],
      spread: [0xe58b45, 0xffd28a],
      cannon: [0xd94b3d, 0xff9c68],
      rapid: [0x72c7b8, 0xc7fff0],
      precision: [0xa5c878, 0xeaffd1],
    };
    const [main, bright] = colors[id];
    const w = id === 'cannon' ? 12 : id === 'precision' ? 14 : 8;
    const h = id === 'cannon' ? 8 : 4;
    makeTexture(scene, `proj_${id}`, w, h, (ctx) => {
      px(ctx, 0, Math.floor(h / 2) - 1, w - 2, 2, numToHex(main));
      px(ctx, w - 4, 0, 4, h, numToHex(bright));
      px(ctx, 2, Math.floor(h / 2), Math.max(2, w - 6), 1, numToHex(bright));
    });
  }
  makeTexture(scene, 'proj_enemy', 9, 4, (ctx) => {
    px(ctx, 0, 1, 8, 2, '#d94b3d');
    px(ctx, 5, 0, 4, 4, '#ffb26b');
  });
  makeTexture(scene, 'proj_elite', 10, 5, (ctx) => {
    px(ctx, 0, 1, 9, 3, '#a86bd0');
    px(ctx, 6, 0, 4, 5, '#ecc2ff');
  });
  makeTexture(scene, 'proj_boss', 14, 8, (ctx) => {
    px(ctx, 0, 2, 12, 4, '#e0513b');
    px(ctx, 8, 0, 6, 8, '#ffba73');
    px(ctx, 10, 2, 3, 4, '#fff1cf');
  });
  makeTexture(scene, 'proj_mortar', 10, 10, (ctx) => {
    px(ctx, 2, 0, 6, 10, '#d94b3d');
    px(ctx, 0, 2, 10, 6, '#f2994a');
    px(ctx, 3, 3, 4, 4, '#ffe3a8');
  });
  makeTexture(scene, 'particle', 3, 3, (ctx) => px(ctx, 0, 0, 3, 3, '#ffffff'));
  makeTexture(scene, 'smoke', 8, 8, (ctx) => {
    px(ctx, 2, 0, 4, 8, '#88948a');
    px(ctx, 0, 2, 8, 4, '#88948a');
    px(ctx, 2, 2, 4, 4, '#b4beb2');
  });
  makeTexture(scene, 'muzzle', 12, 10, (ctx) => {
    px(ctx, 0, 3, 6, 4, '#fff5c9');
    px(ctx, 5, 1, 4, 8, '#ffcf6b');
    px(ctx, 8, 3, 4, 4, '#e57b39');
  });
  makeTexture(scene, 'warning', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#d94b3d');
    px(ctx, 2, 2, 12, 12, '#2a1210');
    px(ctx, 7, 4, 2, 6, '#ffba73');
    px(ctx, 7, 11, 2, 2, '#ffba73');
  });
}

export function generateGunSkinTextures(scene: Phaser.Scene, skinId: string): boolean {
  const weapon = skinId.split('_')[0] as WeaponId;
  const def = skinForWeapon(skinId, weapon);
  if (!def) return false;
  makeTexture(scene, `gun_skin_${skinId}`, 30, 12, (ctx) => drawWeapon(ctx, weapon, 1, def));
  const w = weapon === 'cannon' ? 12 : weapon === 'precision' ? 14 : 8;
  const h = weapon === 'cannon' ? 8 : 4;
  makeTexture(scene, `proj_skin_${skinId}`, w, h, (ctx) => {
    px(ctx, 0, Math.floor(h / 2) - 1, w - 2, 2, def.accent);
    px(ctx, w - 4, 0, 4, h, def.detail);
    px(ctx, 2, Math.floor(h / 2), Math.max(2, w - 6), 1, def.base);
    if (def.pattern === 'glow' || def.pattern === 'metal' || def.pattern === 'event') {
      px(ctx, Math.floor(w / 2), 0, 2, h, def.detail);
    }
  });
  return true;
}

function generatePickupsAndProps(scene: Phaser.Scene): void {
  makeTexture(scene, 'pickup_medkit', 16, 16, (ctx) => {
    px(ctx, 2, 2, 12, 12, '#d8ded4');
    px(ctx, 2, 2, 12, 2, '#88948a');
    px(ctx, 7, 4, 2, 8, '#d94b3d');
    px(ctx, 4, 7, 8, 2, '#d94b3d');
  });
  makeTexture(scene, 'pickup_energy', 16, 16, (ctx) => {
    px(ctx, 3, 1, 10, 14, '#2b3d3b');
    px(ctx, 5, 3, 6, 10, '#72c7b8');
    px(ctx, 6, 4, 4, 8, '#d7fff4');
    px(ctx, 6, 0, 4, 2, '#e6b455');
  });
  makeTexture(scene, 'pickup_score', 16, 16, (ctx) => {
    px(ctx, 2, 2, 12, 12, '#7a5a22');
    px(ctx, 4, 4, 8, 8, '#e6b455');
    px(ctx, 6, 5, 2, 6, '#fff3c4');
    px(ctx, 9, 5, 2, 6, '#fff3c4');
  });
  makeTexture(scene, 'target_relay', 28, 38, (ctx) => {
    px(ctx, 4, 0, 20, 4, '#4c5a4e');
    px(ctx, 6, 4, 16, 26, '#2b352c');
    px(ctx, 8, 7, 12, 18, '#3f4d40');
    px(ctx, 10, 9, 8, 8, '#e05a3c');
    px(ctx, 12, 11, 4, 4, '#ffc078');
    px(ctx, 2, 30, 24, 6, '#1d241e');
    px(ctx, 12, 24, 4, 8, '#6b7b68');
  });
  makeTexture(scene, 'target_node', 28, 38, (ctx) => {
    px(ctx, 6, 0, 16, 32, '#253434');
    px(ctx, 8, 3, 12, 24, '#38504e');
    px(ctx, 10, 6, 8, 16, '#72c7b8');
    px(ctx, 11, 8, 6, 12, '#d7fff4');
    px(ctx, 2, 30, 24, 6, '#1a2626');
    px(ctx, 4, 2, 2, 30, '#4e9c9a');
    px(ctx, 22, 2, 2, 30, '#4e9c9a');
  });
  makeTexture(scene, 'exit_gate', 52, 72, (ctx) => {
    px(ctx, 0, 0, 52, 72, '#1b231d');
    px(ctx, 3, 3, 46, 66, '#2f3d31');
    px(ctx, 8, 8, 36, 58, '#0f1812');
    px(ctx, 10, 10, 32, 54, '#3f6b48');
    px(ctx, 12, 12, 28, 50, '#101c15');
    px(ctx, 4, 4, 4, 64, '#6c8a5c');
    px(ctx, 44, 4, 4, 64, '#6c8a5c');
    px(ctx, 8, 2, 36, 4, '#a5c878');
    px(ctx, 22, 0, 8, 4, '#e59b3c');
  });
}

function generateTiles(scene: Phaser.Scene): void {
  const palettes: Record<number, { base: number; dark: number; light: number; accent: number }> = {};
  for (const stage of STAGES) {
    palettes[stage.number] = {
      base: stage.palette.ground,
      dark: hexToNum(shade(numToHex(stage.palette.ground), 0.62)),
      light: hexToNum(shade(numToHex(stage.palette.ground), 1.2)),
      accent: stage.palette.accent,
    };
  }
  for (let n = 1; n <= STAGES.length; n++) {
    const p = palettes[n];
    const r = rng(n * 7919);
    for (const kind of ['ground', 'metal', 'platform', 'cover'] as const) {
      makeTexture(scene, `tile_${kind}_${n}`, 32, 32, (ctx) => {
        px(ctx, 0, 0, 32, 32, numToHex(kind === 'metal' ? p.dark : p.base));
        if (kind === 'ground') {
          px(ctx, 0, 0, 32, 3, numToHex(p.light));
          px(ctx, 0, 3, 32, 1, numToHex(p.dark));
          for (let i = 0; i < 16; i++) {
            px(ctx, Math.floor(r() * 30), 5 + Math.floor(r() * 25), 2 + Math.floor(r() * 3), 2, numToHex(r() > 0.5 ? p.dark : p.light));
          }
          px(ctx, 4, 14, 8, 2, numToHex(p.dark));
          px(ctx, 20, 24, 7, 2, numToHex(p.dark));
        } else if (kind === 'metal') {
          px(ctx, 0, 0, 32, 2, numToHex(p.light));
          px(ctx, 0, 30, 32, 2, '#131816');
          px(ctx, 2, 5, 28, 20, numToHex(p.base));
          px(ctx, 2, 5, 28, 1, numToHex(p.light));
          px(ctx, 14, 5, 2, 20, numToHex(p.dark));
          px(ctx, 4, 9, 2, 2, numToHex(p.accent));
          px(ctx, 25, 20, 2, 2, numToHex(p.accent));
        } else if (kind === 'platform') {
          px(ctx, 0, 0, 32, 4, numToHex(p.light));
          px(ctx, 0, 4, 32, 3, numToHex(p.dark));
          px(ctx, 0, 7, 32, 25, 'rgba(0,0,0,0)');
          px(ctx, 3, 4, 3, 3, numToHex(p.accent));
          px(ctx, 26, 4, 3, 3, numToHex(p.accent));
          for (let x = 0; x < 32; x += 8) px(ctx, x, 0, 1, 4, numToHex(p.dark));
        } else {
          px(ctx, 0, 0, 32, 32, numToHex(p.base));
          px(ctx, 0, 0, 32, 3, numToHex(p.light));
          px(ctx, 0, 0, 3, 32, numToHex(p.light));
          px(ctx, 29, 0, 3, 32, numToHex(p.dark));
          px(ctx, 3, 3, 26, 26, numToHex(p.dark));
          px(ctx, 6, 6, 20, 20, numToHex(p.base));
          px(ctx, 12, 12, 8, 8, numToHex(p.accent));
        }
      });
    }
  }
}

function generateBackgrounds(scene: Phaser.Scene): void {
  for (const stage of STAGES) {
    const p = stage.palette;
    const r = rng(stage.number * 104729);
    const farKey = `bg_far_${stage.number}`;
    const midKey = `bg_mid_${stage.number}`;
    makeTexture(scene, farKey, 480, 270, (ctx) => {
      px(ctx, 0, 0, 480, 270, numToHex(p.skyTop));
      for (let y = 0; y < 270; y += 3) {
        const t = y / 270;
        const c = shade(numToHex(p.skyTop), 1 + t * (hexToNum(numToHex(p.skyBottom)) / hexToNum(numToHex(p.skyTop)) - 1) * 0.4);
        px(ctx, 0, y, 480, 3, c);
      }
      const style = stage.backgroundStyle;
      if (style === 'underground') {
        // cave/tunnel ceiling and rib arches
        px(ctx, 0, 0, 480, 34, '#0b1011');
        for (let x = 0; x < 480; x += 80) {
          px(ctx, x, 30, 12, 190, '#131c1d');
          px(ctx, x + 68, 30, 12, 190, '#131c1d');
          px(ctx, x, 28, 80, 8, '#182425');
          px(ctx, x + 36, 36, 4, 80, numToHex(p.accent));
          px(ctx, x + 34, 34, 8, 4, numToHex(p.glow));
        }
      } else {
        // skyline silhouettes
        let x = 0;
        while (x < 480) {
          const w = 22 + Math.floor(r() * 48);
          const h = 55 + Math.floor(r() * 130);
          const y = 270 - h;
          px(ctx, x, y, w, h, numToHex(p.far));
          px(ctx, x, y, w, 2, shade(numToHex(p.far), 1.35));
          if (style === 'industrial' || style === 'command') {
            if (r() > 0.55) {
              px(ctx, x + Math.floor(w / 3), y - 26, 6, 26, numToHex(p.far));
              px(ctx, x + Math.floor(w / 3) - 2, y - 28, 10, 3, numToHex(p.accent));
            }
          }
          if (r() > 0.45) {
            for (let wy = y + 8; wy < 255; wy += 12) {
              for (let wx = x + 4; wx < x + w - 4; wx += 9) {
                if (r() > 0.68) px(ctx, wx, wy, 3, 4, numToHex(p.glow));
              }
            }
          }
          x += w + 3 + Math.floor(r() * 8);
        }
      }
      // smoke / haze band
      for (let i = 0; i < 18; i++) {
        px(ctx, Math.floor(r() * 480), 175 + Math.floor(r() * 70), 20 + Math.floor(r() * 60), 4, 'rgba(12,16,13,0.22)');
      }
    });

    makeTexture(scene, midKey, 480, 270, (ctx) => {
      const style = stage.backgroundStyle;
      if (style === 'checkpoint') {
        for (let x = 0; x < 480; x += 120) {
          px(ctx, x + 10, 150, 42, 120, numToHex(p.mid));
          px(ctx, x + 8, 142, 46, 10, '#1b231c');
          px(ctx, x + 48, 120, 5, 150, '#212b22');
          px(ctx, x + 44, 118, 14, 4, numToHex(p.glow));
          px(ctx, x + 20, 165, 8, 8, '#141a15');
        }
      } else if (style === 'industrial') {
        for (let x = 0; x < 480; x += 96) {
          px(ctx, x, 110, 18, 160, numToHex(p.mid));
          px(ctx, x + 18, 190, 78, 8, '#2b241c');
          px(ctx, x + 40, 150, 22, 40, '#3a2f24');
          px(ctx, x + 46, 162, 10, 14, numToHex(p.glow));
          px(ctx, x + 6, 100, 24, 10, '#312820');
        }
      } else if (style === 'underground') {
        for (let x = 0; x < 480; x += 96) {
          px(ctx, x + 12, 185, 72, 85, '#1c2828');
          px(ctx, x + 18, 195, 10, 75, '#263535');
          px(ctx, x + 68, 195, 10, 75, '#263535');
          px(ctx, x + 24, 205, 48, 3, numToHex(p.glow));
        }
      } else if (style === 'command') {
        for (let x = 0; x < 480; x += 160) {
          px(ctx, x + 20, 105, 60, 165, numToHex(p.mid));
          px(ctx, x + 44, 70, 12, 40, numToHex(p.mid));
          px(ctx, x + 48, 64, 4, 8, numToHex(p.glow));
          px(ctx, x + 30, 130, 40, 4, '#1a1214');
          px(ctx, x + 30, 160, 40, 4, '#1a1214');
        }
      } else {
        for (let x = 0; x < 480; x += 90) {
          const h = 75 + Math.floor(r() * 60);
          px(ctx, x, 270 - h, 62, h, numToHex(p.mid));
          px(ctx, x - 4, 270 - h - 6, 70, 6, shade(numToHex(p.mid), 0.8));
          px(ctx, x + 10, 270 - h + 14, 10, 12, '#141b15');
          px(ctx, x + 38, 270 - h + 14, 10, 12, '#141b15');
          if (r() > 0.6) px(ctx, x + 50, 270 - h - 14, 4, 14, '#2b352c');
        }
      }
      px(ctx, 0, 258, 480, 12, shade(numToHex(p.mid), 0.6));
    });
  }
}

export class PixelArtFactory {
  static generateAll(scene: Phaser.Scene, appearance: AppearanceConfig): void {
    generatePlayerTextures(scene, appearance);
    const enemyKinds: EnemyKind[] = [
      'basic', 'fast', 'heavy', 'special', 'elite',
      'miniboss_warden', 'miniboss_stalker', 'boss_vex',
    ];
    for (const kind of enemyKinds) {
      generateCharacterTextures(scene, `enemy_${kind}`, enemySpec(kind));
    }
    generateWeaponsAndProjectiles(scene);
    generatePickupsAndProps(scene);
    generateTiles(scene);
    generateBackgrounds(scene);
  }

  static regeneratePlayer(scene: Phaser.Scene, appearance: AppearanceConfig): void {
    generatePlayerTextures(scene, appearance);
  }
}
