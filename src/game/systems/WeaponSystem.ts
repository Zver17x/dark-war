import { WEAPONS, type WeaponDef } from '../data/weapons';
import type { WeaponId } from '../types';

export interface ShotSpec {
  angleOffsetDeg: number;
  damage: number;
  speed: number;
  pierce: number;
  texture: string;
  scale: number;
  isSpecial: boolean;
  splashRadius?: number;
}

export interface WeaponUpdateResult {
  shots: ShotSpec[];
  startedReload: boolean;
  finishedReload: boolean;
  specialActivated: boolean;
  surgeActive: boolean;
  railBeam: { damage: number; range: number } | null;
}

export class WeaponSystem {
  readonly def: WeaponDef;
  ammo: number;
  reloading = false;
  reloadTimer = 0;
  private fireCooldown = 0;
  specialCooldown = 0;
  surgeTimer = 0;

  constructor(weapon: WeaponId) {
    this.def = WEAPONS[weapon];
    this.ammo = this.def.maxAmmo;
  }

  get specialCharge(): number {
    return 1 - Math.min(1, this.specialCooldown / this.def.specialCooldown);
  }

  get specialReady(): boolean {
    return this.specialCooldown <= 0;
  }

  get reloadProgress(): number {
    return this.reloading ? 1 - this.reloadTimer / this.def.reloadTime : 0;
  }

  get surgeActive(): boolean {
    return this.surgeTimer > 0;
  }

  addAmmo(amount: number): void {
    this.ammo = Math.min(this.def.maxAmmo, this.ammo + amount);
    if (this.ammo >= this.def.maxAmmo) {
      this.reloading = false;
      this.reloadTimer = 0;
    }
  }

  refill(): void {
    this.ammo = this.def.maxAmmo;
    this.reloading = false;
    this.reloadTimer = 0;
  }

  update(dt: number, wantsFire: boolean, wantsReload: boolean, wantsSpecial: boolean): WeaponUpdateResult {
    const result: WeaponUpdateResult = {
      shots: [], startedReload: false, finishedReload: false,
      specialActivated: false, surgeActive: false, railBeam: null,
    };
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    this.specialCooldown = Math.max(0, this.specialCooldown - dt);
    this.surgeTimer = Math.max(0, this.surgeTimer - dt);

    if (wantsReload && !this.reloading && this.ammo < this.def.maxAmmo) {
      this.reloading = true;
      this.reloadTimer = this.def.reloadTime;
      result.startedReload = true;
    }

    if (this.reloading) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.refill();
        result.finishedReload = true;
      }
      return result;
    }

    if (wantsSpecial && this.specialReady) {
      this.specialCooldown = this.def.specialCooldown;
      result.specialActivated = true;
      switch (this.def.id) {
        case 'standard':
          result.shots.push({ angleOffsetDeg: 0, damage: this.def.damage * 3.2, speed: 1150, pierce: 4, texture: 'proj_standard', scale: 1.8, isSpecial: true });
          break;
        case 'spread':
          for (let i = -3; i <= 3; i++) {
            result.shots.push({ angleOffsetDeg: i * 7, damage: this.def.damage * 1.35, speed: 700, pierce: 0, texture: 'proj_spread', scale: 1.2, isSpecial: true });
          }
          break;
        case 'cannon':
          result.shots.push({ angleOffsetDeg: 0, damage: this.def.damage * 2.4, speed: 430, pierce: 3, texture: 'proj_cannon', scale: 2.2, isSpecial: true, splashRadius: 95 });
          break;
        case 'rapid':
          this.refill();
          this.surgeTimer = 4;
          break;
        case 'precision':
          result.railBeam = { damage: this.def.damage * 3.6, range: 1300 };
          break;
      }
    }

    const rate = this.def.fireRate * (this.surgeTimer > 0 ? 1.6 : 1);
    if (wantsFire && this.fireCooldown <= 0 && this.ammo > 0) {
      this.ammo--;
      this.fireCooldown = 1 / rate;
      const count = this.def.projectileCount;
      for (let i = 0; i < count; i++) {
        const offset = count === 1
          ? (Math.random() - 0.5) * this.def.spreadDeg
          : (i - (count - 1) / 2) * this.def.spreadDeg;
        result.shots.push({
          angleOffsetDeg: offset,
          damage: this.def.damage,
          speed: this.def.projectileSpeed,
          pierce: this.def.pierce,
          texture: `proj_${this.def.id}`,
          scale: this.def.id === 'cannon' ? 1.2 : 1,
          isSpecial: false,
        });
      }
      if (this.ammo <= 0) {
        this.reloading = true;
        this.reloadTimer = this.def.reloadTime;
        result.startedReload = true;
      }
    } else if (wantsFire && this.ammo <= 0 && !this.reloading) {
      this.reloading = true;
      this.reloadTimer = this.def.reloadTime;
      result.startedReload = true;
    }

    result.surgeActive = this.surgeTimer > 0;
    return result;
  }
}
