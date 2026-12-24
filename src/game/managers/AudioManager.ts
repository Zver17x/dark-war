import type { SettingsData, WeaponId } from '../types';

type TrackName = 'none' | 'menu' | 'gameplay' | 'boss';
type SfxName =
  | 'ui'
  | 'uiConfirm'
  | 'jump'
  | 'land'
  | 'step'
  | 'shoot'
  | 'reload'
  | 'reloadDone'
  | 'dodge'
  | 'hit'
  | 'kill'
  | 'enemyShoot'
  | 'hurt'
  | 'explosion'
  | 'pickup'
  | 'special'
  | 'telegraph'
  | 'bossIntro'
  | 'victory'
  | 'gameOver'
  | 'objective';

const TRACK_NOTES: Record<Exclude<TrackName, 'none'>, { bass: number[]; lead: number[]; tempo: number }> = {
  menu: {
    bass: [55, 0, 55, 0, 65.4, 0, 49, 0, 55, 0, 55, 0, 73.4, 0, 65.4, 0],
    lead: [220, 0, 261.6, 0, 196, 0, 0, 220, 293.7, 0, 261.6, 0, 220, 0, 196, 0],
    tempo: 145,
  },
  gameplay: {
    bass: [65.4, 65.4, 0, 65.4, 73.4, 0, 65.4, 0, 58.3, 58.3, 0, 58.3, 65.4, 0, 73.4, 0],
    lead: [261.6, 0, 311.1, 0, 293.7, 0, 261.6, 0, 233.1, 0, 261.6, 0, 311.1, 0, 349.2, 0],
    tempo: 175,
  },
  boss: {
    bass: [49, 49, 55, 49, 61.7, 49, 55, 49, 49, 49, 65.4, 49, 73.4, 61.7, 55, 49],
    lead: [196, 233.1, 0, 293.7, 277.2, 0, 233.1, 196, 349.2, 0, 311.1, 277.2, 233.1, 196, 0, 185],
    tempo: 205,
  },
};

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private currentTrack: TrackName = 'none';
  private step = 0;
  private timer: number | null = null;
  private settings: SettingsData;
  private weapon: WeaponId = 'standard';

  constructor(settings: SettingsData) {
    this.settings = { ...settings };
  }

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      try {
        this.ctx = new Ctor();
        this.masterGain = this.ctx.createGain();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.noiseBuffer = this.createNoiseBuffer();
        this.applyVolumes();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
  }

  resume(): void {
    this.unlock();
  }

  private createNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * 0.5);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  setSettings(settings: SettingsData): void {
    this.settings = { ...settings };
    this.applyVolumes();
  }

  setWeapon(weapon: WeaponId): void {
    this.weapon = weapon;
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.masterVolume, now, 0.02);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.32, now, 0.02);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume * 0.55, now, 0.02);
  }

  playTrack(track: TrackName): void {
    if (track === this.currentTrack) return;
    this.currentTrack = track;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (track === 'none') return;
    this.unlock();
    this.step = 0;
    const def = TRACK_NOTES[track];
    const tick = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const i = this.step % def.bass.length;
      const t = this.ctx.currentTime + 0.02;
      const stepDur = 60 / def.tempo / 2;
      if (def.bass[i] > 0) this.tone(def.bass[i], t, stepDur * 0.9, 'sawtooth', 0.28, this.musicGain, 420);
      if (def.lead[i] > 0) this.tone(def.lead[i], t, stepDur * 0.75, 'square', 0.13, this.musicGain, 1400);
      if (i % 4 === 2) this.noise(t, 0.06, 0.08, this.musicGain, 1800);
      this.step++;
    };
    tick();
    this.timer = window.setInterval(tick, (60 / def.tempo / 2) * 1000);
  }

  private tone(
    freq: number,
    at: number,
    duration: number,
    type: OscillatorType,
    gainVal: number,
    out: GainNode | null,
    lowpass = 4000,
    slideTo?: number,
  ): void {
    if (!this.ctx || !out) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), at);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainVal), at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(at);
    osc.stop(at + duration + 0.02);
  }

  private noise(at: number, duration: number, gainVal: number, out: GainNode | null, highpass = 400): void {
    if (!this.ctx || !out || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.0002, gainVal), at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(at);
    src.stop(at + duration + 0.02);
  }

  play(name: SfxName): void {
    if (this.settings.masterVolume <= 0 || this.settings.sfxVolume <= 0) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    const t = this.ctx.currentTime + 0.005;
    const out = this.sfxGain;
    switch (name) {
      case 'ui':
        this.tone(520, t, 0.05, 'square', 0.12, out, 2200, 680);
        break;
      case 'uiConfirm':
        this.tone(440, t, 0.07, 'square', 0.15, out, 2400);
        this.tone(660, t + 0.07, 0.1, 'square', 0.15, out, 2400);
        break;
      case 'jump':
        this.tone(190, t, 0.14, 'square', 0.16, out, 1200, 380);
        break;
      case 'land':
        this.noise(t, 0.07, 0.12, out, 180);
        break;
      case 'step':
        this.noise(t, 0.035, 0.055, out, 300);
        break;
      case 'shoot': {
        const p: Record<WeaponId, [number, number, number]> = {
          standard: [680, 0.1, 0.2],
          spread: [320, 0.16, 0.28],
          cannon: [150, 0.26, 0.36],
          rapid: [920, 0.055, 0.13],
          precision: [540, 0.19, 0.26],
        };
        const [f, dur, vol] = p[this.weapon];
        this.tone(f, t, dur, 'sawtooth', vol, out, 3400, f * 0.35);
        this.noise(t, dur * 0.6, vol * 0.5, out, 900);
        break;
      }
      case 'reload':
        this.tone(260, t, 0.06, 'square', 0.12, out, 1400);
        this.noise(t + 0.05, 0.05, 0.08, out, 1200);
        break;
      case 'reloadDone':
        this.tone(520, t, 0.06, 'square', 0.14, out, 2000);
        this.tone(780, t + 0.06, 0.08, 'square', 0.14, out, 2000);
        break;
      case 'dodge':
        this.noise(t, 0.14, 0.15, out, 600);
        this.tone(300, t, 0.1, 'triangle', 0.1, out, 1000, 120);
        break;
      case 'hit':
        this.tone(210, t, 0.05, 'square', 0.14, out, 1100, 90);
        break;
      case 'kill':
        this.noise(t, 0.22, 0.2, out, 220);
        this.tone(130, t, 0.24, 'sawtooth', 0.2, out, 700, 45);
        break;
      case 'enemyShoot':
        this.tone(310, t, 0.09, 'sawtooth', 0.09, out, 1200, 160);
        break;
      case 'hurt':
        this.tone(160, t, 0.18, 'sawtooth', 0.24, out, 900, 70);
        this.noise(t, 0.12, 0.18, out, 200);
        break;
      case 'explosion':
        this.noise(t, 0.45, 0.3, out, 100);
        this.tone(90, t, 0.42, 'sawtooth', 0.28, out, 600, 32);
        break;
      case 'pickup':
        this.tone(580, t, 0.08, 'square', 0.16, out, 2600);
        this.tone(880, t + 0.08, 0.11, 'square', 0.16, out, 2600);
        break;
      case 'special':
        this.tone(240, t, 0.3, 'sawtooth', 0.22, out, 2600, 920);
        this.tone(480, t + 0.1, 0.25, 'square', 0.14, out, 2600, 1400);
        break;
      case 'telegraph':
        this.tone(760, t, 0.12, 'square', 0.16, out, 2000);
        this.tone(760, t + 0.18, 0.12, 'square', 0.16, out, 2000);
        break;
      case 'bossIntro':
        this.tone(73, t, 0.7, 'sawtooth', 0.3, out, 500);
        this.tone(110, t + 0.25, 0.65, 'sawtooth', 0.22, out, 700);
        this.noise(t + 0.4, 0.4, 0.18, out, 150);
        break;
      case 'objective':
        this.tone(440, t, 0.08, 'square', 0.16, out, 2400);
        this.tone(554, t + 0.08, 0.08, 'square', 0.16, out, 2400);
        this.tone(659, t + 0.16, 0.18, 'square', 0.18, out, 2400);
        break;
      case 'victory':
        [392, 523.3, 659.3, 784].forEach((f, i) => this.tone(f, t + i * 0.13, 0.26, 'square', 0.17, out, 2600));
        break;
      case 'gameOver':
        [330, 277, 220, 165].forEach((f, i) => this.tone(f, t + i * 0.18, 0.32, 'sawtooth', 0.18, out, 900));
        break;
    }
  }

  // Ambient industrial hum used during gameplay
  playAmbient(): void {
    if (!this.ctx || this.ctx.state !== 'running' || !this.sfxGain) return;
    this.noise(this.ctx.currentTime, 0.35, 0.03, this.sfxGain, 90);
  }

  dispose(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.currentTrack = 'none';
    if (this.ctx) void this.ctx.close();
    this.ctx = null;
  }
}
