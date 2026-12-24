import type { HudState } from '../game/types';
import { formatTime } from './UIContext';

export class HUD {
  readonly el: HTMLElement;
  private hpFill: HTMLElement;
  private hpText: HTMLElement;
  private lives: HTMLElement;
  private stageName: HTMLElement;
  private objective: HTMLElement;
  private objectiveMarker: HTMLElement;
  private score: HTMLElement;
  private time: HTMLElement;
  private weapon: HTMLElement;
  private ammoFill: HTMLElement;
  private ammoText: HTMLElement;
  private specialFill: HTMLElement;
  private specialText: HTMLElement;
  private dodge: HTMLElement;
  private bossBar: HTMLElement;
  private bossName: HTMLElement;
  private bossFill: HTMLElement;
  private bossPhase: HTMLElement;
  private toast: HTMLElement;
  private toastTimer = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'hud';
    this.el.innerHTML = `
      <div class="hud-top">
        <div class="hud-box">
          <div class="hud-label">พลังชีวิต <span id="hud-hp-text">100/100</span></div>
          <div class="bar hp"><i id="hud-hp-fill"></i></div>
          <div class="hud-lives" id="hud-lives">♥ ♥ ♥</div>
        </div>
        <div class="hud-box hud-center">
          <div class="hud-label" id="hud-stage">ด่าน 01</div>
          <div class="hud-objective" id="hud-objective"></div>
          <div class="hud-label" id="hud-marker"></div>
        </div>
        <div class="hud-box hud-right">
          <div class="hud-label">คะแนน <span id="hud-time">00:00</span></div>
          <div class="hud-score" id="hud-score">0</div>
          <div class="hud-label" id="hud-weapon"></div>
          <div class="bar ammo"><i id="hud-ammo-fill"></i></div>
          <div class="hud-label"><span id="hud-ammo-text"></span> · <span id="hud-dodge"></span></div>
          <div class="bar special"><i id="hud-special-fill"></i></div>
          <div class="hud-label" id="hud-special-text"></div>
        </div>
      </div>
      <div class="boss-bar" id="hud-boss-bar">
        <div class="row between" style="margin-bottom:3px">
          <span id="hud-boss-name" style="color:#ffb26b"></span>
          <span id="hud-boss-phase" class="muted"></span>
        </div>
        <div class="bar"><i id="hud-boss-fill" style="width:100%"></i></div>
      </div>
      <div class="hud-toast" id="hud-toast"></div>
    `;
    const q = (id: string) => this.el.querySelector(`#${id}`) as HTMLElement;
    this.hpFill = q('hud-hp-fill');
    this.hpText = q('hud-hp-text');
    this.lives = q('hud-lives');
    this.stageName = q('hud-stage');
    this.objective = q('hud-objective');
    this.objectiveMarker = q('hud-marker');
    this.score = q('hud-score');
    this.time = q('hud-time');
    this.weapon = q('hud-weapon');
    this.ammoFill = q('hud-ammo-fill');
    this.ammoText = q('hud-ammo-text');
    this.specialFill = q('hud-special-fill');
    this.specialText = q('hud-special-text');
    this.dodge = q('hud-dodge');
    this.bossBar = q('hud-boss-bar');
    this.bossName = q('hud-boss-name');
    this.bossFill = q('hud-boss-fill');
    this.bossPhase = q('hud-boss-phase');
    this.toast = q('hud-toast');
  }

  setActive(active: boolean): void {
    this.el.classList.toggle('active', active);
    if (!active) {
      this.toast.classList.remove('show');
      this.bossBar.classList.remove('active');
    }
  }

  update(s: HudState): void {
    const hpPct = Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100));
    this.hpFill.style.width = `${hpPct}%`;
    this.hpText.textContent = `${Math.ceil(s.hp)}/${s.maxHp}`;
    this.lives.textContent = `${'♥ '.repeat(s.lives).trim() || 'ไม่มีชีวิตเหลือ'} (${s.lives}/3)`;
    this.stageName.textContent = `ด่าน ${String(s.stageNumber).padStart(2, '0')} // ${s.stageName}`;
    this.objective.textContent = `${s.objectiveText}  |  ${s.objectiveProgress}`;
    if (s.objectiveMarker) {
      const arrow = s.objectiveMarker.direction === 'left' ? '◀' : s.objectiveMarker.direction === 'right' ? '▶' : '◆';
      this.objectiveMarker.textContent = s.objectiveMarker.completed
        ? `✓ ${s.objectiveMarker.label}`
        : `${arrow} ${s.objectiveMarker.label} · ${Math.round(s.objectiveMarker.distance)} ม.`;
      this.objectiveMarker.style.color = s.objectiveMarker.completed ? 'var(--olive-bright)' : 'var(--amber)';
    } else this.objectiveMarker.textContent = '';
    this.score.textContent = s.score.toLocaleString();
    this.time.textContent = formatTime(s.timeUsed);
    this.weapon.textContent = s.weaponName;
    this.ammoFill.style.width = `${(s.ammo / s.maxAmmo) * 100}%`;
    this.ammoText.textContent = s.reloading ? `กำลังรีโหลด ${Math.round(s.reloadProgress * 100)}%` : `กระสุน ${s.ammo}/${s.maxAmmo}`;
    this.dodge.textContent = s.dodgeReady ? 'หลบพร้อม' : 'หลบ...';
    this.specialFill.style.width = `${s.specialCharge * 100}%`;
    this.specialText.textContent = s.specialReady ? 'สกิลพร้อม' : `สกิล ${Math.round(s.specialCharge * 100)}%`;
    if (s.boss) {
      this.bossBar.classList.add('active');
      this.bossName.textContent = s.boss.name;
      this.bossFill.style.width = `${Math.max(0, (s.boss.hp / s.boss.maxHp) * 100)}%`;
      this.bossPhase.textContent = `เฟส ${s.boss.phase}`;
    } else {
      this.bossBar.classList.remove('active');
    }
  }

  showToast(message: string): void {
    this.toast.textContent = message;
    this.toast.classList.add('show');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 2200);
  }
}
