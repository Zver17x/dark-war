import { STAGES } from '../../game/data/stages';
import { DIFFICULTIES } from '../../game/data/difficulties';
import { WEAPONS, WEAPON_ORDER } from '../../game/data/weapons';
import { STARTING_SKINS, skinForWeapon } from '../../game/data/gunSkins';
import { drawWeapon } from '../../game/assets/PixelArt';
import type { WeaponId } from '../../game/types';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

function statBar(label: string, value: number): HTMLElement {
  return el('div', 'row', `
    <span class="muted pixel" style="width:62px;font-size:10px">${label}</span>
    <span class="pixel" style="color:var(--olive-bright);letter-spacing:1px">${'█'.repeat(value)}${'░'.repeat(5 - value)}</span>
  `);
}

export function createWeaponScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area');
  panel.style.width = 'min(920px, 95vw)';
  const stageNum = ctx.state.pendingStage || ctx.state.selectedStage || 1;
  const stage = STAGES[stageNum - 1];
  const diff = DIFFICULTIES[ctx.save.get().selectedDifficulty];

  panel.innerHTML = `
    <h2 class="panel-title">เลือกอาวุธ</h2>
    <div class="muted" style="margin-bottom:12px">
      กำลังส่งกำลังไปยัง <b style="color:var(--olive-bright)">ด่าน ${stageNum}: ${stage.name}</b> · ความยาก: ${diff.name}
      อาวุธที่เลือกจะล็อกตลอดทั้งด่าน
    </div>
  `;

  const grid = el('div', 'grid');
  grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(265px, 1fr))';
  let selected: WeaponId = ctx.save.get().selectedWeapon;

  const refreshSelection = () => {
    for (const id of WEAPON_ORDER) {
      const card = grid.querySelector(`[data-weapon="${id}"]`) as HTMLElement | null;
      const btn = card?.querySelector('button') as HTMLButtonElement | null;
      if (card && btn) {
        const active = id === selected;
        card.style.borderColor = active ? 'var(--amber)' : 'var(--line)';
        btn.textContent = active ? 'เลือกแล้ว' : 'เลือกอาวุธ';
        btn.classList.toggle('selected', active);
      }
    }
  };

  for (const id of WEAPON_ORDER) {
    const w = WEAPONS[id];
    const card = el('div', 'panel');
    card.dataset.weapon = id;
    card.style.padding = '12px';
    const icon = el('canvas');
    icon.width = 120;
    icon.height = 48;
    icon.style.imageRendering = 'pixelated';
    icon.style.background = '#0d1410';
    icon.style.border = '1px solid var(--line)';
    const ic = icon.getContext('2d')!;
    ic.imageSmoothingEnabled = false;
    const skinId = ctx.save.get().gunSkins.selected[id] ?? STARTING_SKINS[id];
    drawWeapon(ic, id, 3, skinForWeapon(skinId, id));

    card.innerHTML = `
      <div class="row between" style="margin-bottom:8px">
        <div class="pixel" style="color:${'#' + w.color.toString(16).padStart(6, '0')};font-size:13px">${w.name}</div>
      </div>
      <div class="muted" style="font-size:12px;min-height:46px">${w.description}</div>
      <div class="col" style="margin:9px 0;font-size:11px">
        ${statBar('พลัง', w.stats.power)}
        ${statBar('อัตรายิง', w.stats.rate)}
        ${statBar('ระยะ', w.stats.range)}
        ${statBar('ควบคุม', w.stats.control)}
      </div>
      <div class="muted pixel" style="font-size:10px;margin-bottom:8px">
        ความเสียหาย ${w.damage} × ${w.projectileCount} · กระสุน ${w.maxAmmo} · รีโหลด ${w.reloadTime}วิ
      </div>
      <div class="tag warn" style="display:block;margin-bottom:6px">สกิล [E]: ${w.specialName}</div>
      <div class="muted" style="font-size:11px;min-height:32px">${w.specialDescription}</div>
    `;
    card.insertBefore(icon, card.firstChild);
    const sel = button('เลือกอาวุธ', 'btn small');
    sel.onclick = () => {
      ctx.audio.play('uiConfirm');
      selected = id;
      ctx.save.save({ selectedWeapon: id });
      ctx.state.selectedWeapon = id;
      refreshSelection();
    };
    card.appendChild(sel);
    grid.appendChild(card);
  }
  refreshSelection();
  panel.appendChild(grid);

  const actions = el('div', 'row between');
  actions.style.marginTop = '14px';
  const back = button('← ปรับแต่งตัวละคร', 'btn small');
  back.onclick = () => { ctx.audio.play('ui'); ctx.go('customize'); };
  const skins = button('เลือกสกินอาวุธ', 'btn small');
  skins.onclick = () => { ctx.audio.play('ui'); ctx.go('gunSkins'); };
  const confirm = button(`ยืนยันและออกปฏิบัติการ ด่าน ${stageNum}`, 'btn primary');
  confirm.onclick = () => {
    ctx.audio.play('uiConfirm');
    ctx.save.save({ selectedWeapon: selected });
    ctx.go('briefing');
  };
  actions.append(back, skins, confirm);
  panel.appendChild(actions);
  root.appendChild(panel);
  return { el: root };
}
