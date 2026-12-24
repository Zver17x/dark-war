import type { AppState, ScreenId } from '../game/types';
import type { SaveSystem } from '../game/systems/SaveSystem';
import type { AudioManager } from '../game/managers/AudioManager';
import type { InputManager } from '../game/managers/InputManager';

export interface ScreenView {
  el: HTMLElement;
  dispose?: () => void;
}

export interface UIContext {
  save: SaveSystem;
  audio: AudioManager;
  input: InputManager;
  state: AppState;
  go: (screen: ScreenId) => void;
  startStage: (stageNumber: number) => void;
  modal: (options: {
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    onConfirm?: () => void;
    danger?: boolean;
  }) => void;
  toast: (message: string) => void;
  refresh: () => void;
  applySettings: () => void;
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  html = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html) node.innerHTML = html;
  return node;
}

export function button(label: string, className = 'btn'): HTMLButtonElement {
  const b = el('button', className);
  b.type = 'button';
  b.textContent = label;
  return b;
}

export function starsMarkup(count: number): string {
  return `<span class="stars">${'★'.repeat(count)}<span class="off">${'★'.repeat(3 - count)}</span></span>`;
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
