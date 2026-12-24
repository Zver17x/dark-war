import { DEFAULT_KEY_BINDINGS } from '../data/defaults';
import type { KeyBindings } from '../types';

export interface TouchInputState {
  moveX: number;
  moveY: number;
  fire: boolean;
  aimX: number; // normalized -1..1 relative to fire button center
  aimY: number;
  aimActive: boolean;
  jump: boolean;
  dodge: boolean;
  reload: boolean;
  special: boolean;
}

export interface InputSnapshot {
  moveX: number;
  moveY: number;
  jump: boolean;
  jumpPressed: boolean;
  dodge: boolean;
  dodgePressed: boolean;
  reloadPressed: boolean;
  specialPressed: boolean;
  pausePressed: boolean;
  fire: boolean;
  pointerClientX: number;
  pointerClientY: number;
  hasPointerAim: boolean;
  touchAimX: number;
  touchAimY: number;
  touchAimActive: boolean;
}

export class InputManager {
  private bindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  private down = new Set<string>();
  private pressed = new Set<string>();
  private mouseDown = false;
  private pointerClientX = 0;
  private pointerClientY = 0;
  private pointerSeen = false;
  private touch: TouchInputState = {
    moveX: 0, moveY: 0, fire: false, aimX: 0, aimY: 0, aimActive: false,
    jump: false, dodge: false, reload: false, special: false,
  };
  private prevTouch = {
    jump: false, dodge: false, reload: false, special: false,
  };
  private enabled = true;
  private attached = false;
  private canvas: HTMLCanvasElement | null = null;

  attach(canvas: HTMLCanvasElement): void {
    if (this.attached) {
      this.canvas = canvas;
      return;
    }
    this.attached = true;
    this.canvas = canvas;

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('mousemove', this.onMouseMove);
    canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  detatchListeners(): void {
    if (!this.attached) return;
    this.attached = false;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.canvas?.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas?.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas = null;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    // Prevent browser scroll / focused-button activation even while gameplay input is disabled.
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    if (!this.enabled) return;
    if (!this.down.has(e.code)) this.pressed.add(e.code);
    this.down.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.down.delete(e.code);
  };

  private onBlur = (): void => {
    this.down.clear();
    this.pressed.clear();
    this.mouseDown = false;
    this.touch = { ...this.touch, moveX: 0, moveY: 0, fire: false, jump: false, dodge: false, reload: false, special: false, aimActive: false };
  };

  private onMouseMove = (e: MouseEvent): void => {
    this.pointerClientX = e.clientX;
    this.pointerClientY = e.clientY;
    this.pointerSeen = true;
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDown = true;
      this.pointerClientX = e.clientX;
      this.pointerClientY = e.clientY;
      this.pointerSeen = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) this.mouseDown = false;
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.down.clear();
      this.pressed.clear();
      this.mouseDown = false;
    }
  }

  setBindings(bindings: KeyBindings): void {
    this.bindings = { ...bindings };
  }

  getBindings(): KeyBindings {
    return { ...this.bindings };
  }

  setTouchState(state: Partial<TouchInputState>): void {
    this.touch = { ...this.touch, ...state };
  }

  clearFrame(): void {
    this.pressed.clear();
    this.prevTouch.jump = this.touch.jump;
    this.prevTouch.dodge = this.touch.dodge;
    this.prevTouch.reload = this.touch.reload;
    this.prevTouch.special = this.touch.special;
  }

  snapshot(): InputSnapshot {
    const b = this.bindings;
    const isDown = (code: string) => this.down.has(code);
    const isPressed = (code: string) => this.pressed.has(code);
    const left = isDown(b.left) || isDown('ArrowLeft');
    const right = isDown(b.right) || isDown('ArrowRight');
    const up = isDown(b.up) || isDown('ArrowUp');
    const down = isDown(b.down) || isDown('ArrowDown');
    const touchActive = Math.abs(this.touch.moveX) > 0.05 || Math.abs(this.touch.moveY) > 0.05;

    return {
      moveX: (right ? 1 : 0) - (left ? 1 : 0) + (touchActive ? this.touch.moveX : 0),
      moveY: (down ? 1 : 0) - (up ? 1 : 0) + (touchActive ? this.touch.moveY : 0),
      jump: isDown(b.jump) || this.touch.jump,
      jumpPressed: isPressed(b.jump) || (this.touch.jump && !this.prevTouch.jump),
      dodge: isDown(b.dodge) || this.touch.dodge,
      dodgePressed: isPressed(b.dodge) || (this.touch.dodge && !this.prevTouch.dodge),
      reloadPressed: isPressed(b.reload) || (this.touch.reload && !this.prevTouch.reload),
      specialPressed: isPressed(b.special) || (this.touch.special && !this.prevTouch.special),
      pausePressed: isPressed(b.pause) || isPressed('Escape'),
      fire: this.mouseDown || this.touch.fire,
      pointerClientX: this.pointerClientX,
      pointerClientY: this.pointerClientY,
      hasPointerAim: this.pointerSeen && !this.touch.fire,
      touchAimX: this.touch.aimX,
      touchAimY: this.touch.aimY,
      touchAimActive: this.touch.aimActive && this.touch.fire,
    };
  }
}
