import type { InputManager, TouchInputState } from '../game/managers/InputManager';
import type { SettingsData } from '../game/types';

export class TouchControls {
  readonly el: HTMLElement;
  readonly rotateNotice: HTMLElement;
  private input: InputManager;
  private stick: HTMLElement;
  private knob: HTMLElement;
  private buttons: Record<'fire' | 'jump' | 'dodge' | 'special' | 'reload', HTMLElement>;
  private stickPointer: number | null = null;
  private firePointer: number | null = null;
  private buttonPointers = new Map<string, number>();
  private settings: SettingsData;
  private active = false;

  constructor(input: InputManager, settings: SettingsData) {
    this.input = input;
    this.settings = settings;
    this.el = document.createElement('div');
    this.el.id = 'touch-controls';
    this.el.innerHTML = `
      <div class="touch-stick" id="tc-stick"><div class="touch-knob" id="tc-knob"></div></div>
      <button class="touch-btn fire" id="tc-fire" type="button">ยิง<br/>เล็ง</button>
      <button class="touch-btn" id="tc-jump" type="button">กระโดด</button>
      <button class="touch-btn" id="tc-dodge" type="button">หลบ</button>
      <button class="touch-btn special" id="tc-special" type="button">สกิล</button>
      <button class="touch-btn" id="tc-reload" type="button">รีโหลด</button>
    `;
    this.stick = this.el.querySelector('#tc-stick') as HTMLElement;
    this.knob = this.el.querySelector('#tc-knob') as HTMLElement;
    this.buttons = {
      fire: this.el.querySelector('#tc-fire') as HTMLElement,
      jump: this.el.querySelector('#tc-jump') as HTMLElement,
      dodge: this.el.querySelector('#tc-dodge') as HTMLElement,
      special: this.el.querySelector('#tc-special') as HTMLElement,
      reload: this.el.querySelector('#tc-reload') as HTMLElement,
    };
    this.rotateNotice = document.createElement('div');
    this.rotateNotice.id = 'rotate-notice';
    this.rotateNotice.innerHTML = `<div class="rotate-icon">↻</div><div>หมุนอุปกรณ์เป็นแนวนอน</div><div class="muted">Dark War เล่นได้ดีที่สุดในมุมมองแนวนอน</div>`;
    this.applySettings(settings);
    this.bindStick();
    this.bindFire();
    this.bindSimple('jump', 'jump');
    this.bindSimple('dodge', 'dodge');
    this.bindSimple('special', 'special');
    this.bindSimple('reload', 'reload');
    window.addEventListener('resize', this.updateRotateNotice);
    window.addEventListener('orientationchange', this.updateRotateNotice);
  }

  applySettings(settings: SettingsData): void {
    this.settings = settings;
    const scale = settings.touchSize;
    this.el.style.opacity = String(settings.touchOpacity);
    this.stick.style.left = `${18 * scale}px`;
    this.stick.style.bottom = `${20 * scale}px`;
    this.stick.style.width = `${120 * scale}px`;
    this.stick.style.height = `${120 * scale}px`;
    this.knob.style.width = `${48 * scale}px`;
    this.knob.style.height = `${48 * scale}px`;

    const bw = 62 * scale;
    const bh = 62 * scale;
    const gap = 10 * scale;
    const right = 18 * scale;
    const bottom = 18 * scale;
    const positions: Record<keyof typeof this.buttons, [number, number]> = {
      fire: [right, bottom + bh + gap],
      jump: [right + bw + gap, bottom + bh * 2 + gap * 2],
      dodge: [right + bw * 2 + gap * 2, bottom + bh * 2 + gap * 2],
      special: [right + bw + gap, bottom],
      reload: [right + bw * 2 + gap * 2, bottom],
    };
    for (const [k, btn] of Object.entries(this.buttons) as [keyof typeof this.buttons, HTMLElement][]) {
      const [r, b] = positions[k];
      btn.style.right = `${r}px`;
      btn.style.bottom = `${b}px`;
      btn.style.width = `${bw}px`;
      btn.style.height = `${bh}px`;
      btn.style.fontSize = `${11 * scale}px`;
    }
    this.updateRotateNotice();
  }

  setActive(active: boolean): void {
    this.active = active;
    this.el.classList.toggle('active', active);
    if (!active) this.resetAll();
    this.updateRotateNotice();
  }

  private updateRotateNotice = (): void => {
    const isTouch = this.settings.touchEnabled || 'ontouchstart' in window;
    const portrait = window.innerHeight > window.innerWidth;
    this.rotateNotice.classList.toggle('active', this.active && isTouch && portrait && window.innerWidth < 760);
  };

  private resetAll(): void {
    this.stickPointer = null;
    this.firePointer = null;
    this.buttonPointers.clear();
    this.knob.style.transform = 'translate(-50%, -50%)';
    for (const b of Object.values(this.buttons)) b.classList.remove('pressed');
    this.input.setTouchState({
      moveX: 0, moveY: 0, fire: false,
      aimX: 0, aimY: 0, aimActive: false,
      jump: false, dodge: false, reload: false, special: false,
    });
  }

  private bindStick(): void {
    const radius = () => 40 * this.settings.touchSize;
    const move = (e: PointerEvent) => {
      const r = this.stick.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy);
      const max = radius();
      if (dist > max) { dx = (dx / dist) * max; dy = (dy / dist) * max; }
      this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this.input.setTouchState({ moveX: dx / max, moveY: dy / max });
    };
    this.stick.addEventListener('pointerdown', (e) => {
      if (this.stickPointer !== null) return;
      this.stickPointer = e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      move(e);
      e.preventDefault();
    });
    this.stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickPointer) move(e);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.knob.style.transform = 'translate(-50%, -50%)';
      this.input.setTouchState({ moveX: 0, moveY: 0 });
    };
    this.stick.addEventListener('pointerup', end);
    this.stick.addEventListener('pointercancel', end);
  }

  private bindFire(): void {
    const btn = this.buttons.fire;
    const aim = (e: PointerEvent) => {
      const r = btn.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy);
      const state: Partial<TouchInputState> = { fire: true };
      if (dist > 12) {
        state.aimX = dx / dist;
        state.aimY = dy / dist;
        state.aimActive = true;
      } else {
        state.aimActive = false;
      }
      this.input.setTouchState(state);
    };
    btn.addEventListener('pointerdown', (e) => {
      if (this.firePointer !== null) return;
      this.firePointer = e.pointerId;
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('pressed');
      aim(e);
      e.preventDefault();
    });
    btn.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.firePointer) aim(e);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.firePointer) return;
      this.firePointer = null;
      btn.classList.remove('pressed');
      this.input.setTouchState({ fire: false, aimActive: false, aimX: 0, aimY: 0 });
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
  }

  private bindSimple(key: 'jump' | 'dodge' | 'special' | 'reload', field: 'jump' | 'dodge' | 'special' | 'reload'): void {
    const btn = this.buttons[key];
    btn.addEventListener('pointerdown', (e) => {
      if (this.buttonPointers.has(key)) return;
      this.buttonPointers.set(key, e.pointerId);
      btn.setPointerCapture(e.pointerId);
      btn.classList.add('pressed');
      this.input.setTouchState({ [field]: true });
      e.preventDefault();
    });
    const end = (e: PointerEvent) => {
      if (this.buttonPointers.get(key) !== e.pointerId) return;
      this.buttonPointers.delete(key);
      btn.classList.remove('pressed');
      this.input.setTouchState({ [field]: false });
    };
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
  }
}
