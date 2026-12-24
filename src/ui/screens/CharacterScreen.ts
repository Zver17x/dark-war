import {
  ACCESSORY_OPTIONS, ACCENT_COLORS, HAIR_COLORS, HAIR_OPTIONS,
  HELMET_OPTIONS, SKIN_COLORS, UNIFORM_COLORS,
} from '../../game/data/appearance';
import { drawCharacterFrame, playerSpec, FRAME_COUNTS, type AnimState } from '../../game/assets/PixelArt';
import type { AppearanceConfig } from '../../game/types';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

const PREVIEW_STATES: { id: AnimState; label: string }[] = [
  { id: 'idle', label: 'ยืนเฉย' },
  { id: 'run', label: 'วิ่ง' },
  { id: 'jump', label: 'กระโดด' },
  { id: 'shoot', label: 'ยิง' },
  { id: 'reload', label: 'รีโหลด' },
  { id: 'dodge', label: 'หลบ' },
  { id: 'hurt', label: 'รับความเสียหาย' },
  { id: 'death', label: 'ล้มตาย' },
];

export function createCharacterScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area');
  panel.style.width = 'min(900px, 95vw)';
  panel.innerHTML = `
    <h2 class="panel-title">ปรับแต่งตัวละคร</h2>
    <div class="muted" style="margin-bottom:12px">เปลี่ยนได้เฉพาะรูปลักษณ์ — ทุกชุดมีค่าพลังชีวิต ความเร็ว และประสิทธิภาพอาวุธเท่ากันทั้งหมด</div>
  `;

  const body = el('div', 'grid');
  body.style.gridTemplateColumns = 'minmax(220px, 0.8fr) minmax(300px, 1.4fr)';

  // Preview column
  const previewCol = el('div', 'col');
  const canvas = el('canvas');
  canvas.width = 160;
  canvas.height = 200;
  canvas.style.width = '160px';
  canvas.style.height = '200px';
  canvas.style.imageRendering = 'pixelated';
  canvas.style.background = 'linear-gradient(180deg, #131c16, #1f2b21)';
  canvas.style.border = '2px solid var(--line-bright)';
  canvas.style.alignSelf = 'center';
  const pctx = canvas.getContext('2d')!;
  pctx.imageSmoothingEnabled = false;

  const stateRow = el('div', 'col');
  stateRow.style.gap = '5px';
  stateRow.innerHTML = `<div class="muted pixel" style="font-size:10px">แอนิเมชันตัวอย่าง</div>`;
  const stateBtns: Record<string, HTMLButtonElement> = {};
  for (const s of PREVIEW_STATES) {
    const b = button(s.label, 'btn small');
    b.onclick = () => { ctx.audio.play('ui'); previewState = s.id; frame = 0; updateStateBtns(); };
    stateBtns[s.id] = b;
    stateRow.appendChild(b);
  }
  let previewState: AnimState = 'idle';
  let frame = 0;
  let last = 0;
  const updateStateBtns = () => {
    for (const [k, b] of Object.entries(stateBtns)) b.classList.toggle('selected', k === previewState);
  };
  updateStateBtns();
  previewCol.append(canvas, stateRow);

  // Options column
  const optionsCol = el('div', 'col');
  const appearance = () => ctx.save.get().appearance;
  const apply = (patch: Partial<AppearanceConfig>) => {
    ctx.audio.play('ui');
    ctx.save.updateAppearance(patch);
    renderOptions();
  };

  const swatches = (label: string, colors: { id: string; label: string }[], field: 'uniform' | 'accent' | 'skin' | 'hair') => {
    const wrap = el('div', 'col');
    wrap.style.gap = '4px';
    wrap.appendChild(el('div', 'muted pixel', label));
    const row = el('div', 'row');
    for (const c of colors) {
      const b = button('', 'btn small');
      b.title = c.label;
      b.style.width = '34px';
      b.style.height = '26px';
      b.style.padding = '0';
      b.style.background = c.id;
      b.style.borderColor = appearance()[field] === c.id ? '#fff' : 'var(--line-bright)';
      b.onclick = () => apply({ [field]: c.id });
      row.appendChild(b);
    }
    wrap.appendChild(row);
    return wrap;
  };

  const optionRow = <T extends string>(label: string, opts: { id: T; label: string }[], field: keyof AppearanceConfig) => {
    const wrap = el('div', 'col');
    wrap.style.gap = '4px';
    wrap.appendChild(el('div', 'muted pixel', label));
    const row = el('div', 'row');
    for (const o of opts) {
      const b = button(o.label, 'btn small');
      b.classList.toggle('selected', appearance()[field] === o.id);
      b.onclick = () => apply({ [field]: o.id } as Partial<AppearanceConfig>);
      row.appendChild(b);
    }
    wrap.appendChild(row);
    return wrap;
  };

  const renderOptions = () => {
    optionsCol.innerHTML = '';
    optionsCol.append(
      swatches('สีชุดรบ', UNIFORM_COLORS, 'uniform'),
      swatches('สีแต่ง', ACCENT_COLORS, 'accent'),
      swatches('สีผิว', SKIN_COLORS, 'skin'),
      swatches('สีผม', HAIR_COLORS, 'hair'),
      optionRow('หมวก', HELMET_OPTIONS, 'helmet'),
      optionRow('ทรงผม', HAIR_OPTIONS, 'hairStyle'),
      optionRow('อุปกรณ์เสริม', ACCESSORY_OPTIONS, 'accessory'),
    );
  };
  renderOptions();
  body.append(previewCol, optionsCol);
  panel.appendChild(body);

  const actions = el('div', 'row between');
  actions.style.marginTop = '16px';
  const back = button('กลับเมนูหลัก', 'btn small');
  back.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };
  const right = el('div', 'row');
  const reset = button('รีเซ็ตรูปลักษณ์', 'btn small danger');
  reset.onclick = () => {
    ctx.audio.play('ui');
    ctx.save.updateAppearance({
      uniform: '#4d6246', accent: '#c47d3a', skin: '#d6a47c', hair: '#2e241e',
      helmet: 'helmet', hairStyle: 'short', accessory: 'scarf',
    });
    renderOptions();
    ctx.toast('รีเซ็ตรูปลักษณ์เป็นค่าเริ่มต้นแล้ว');
  };
  const saveBtn = button('บันทึก', 'btn small');
  saveBtn.onclick = () => {
    ctx.audio.play('uiConfirm');
    ctx.save.save();
    ctx.toast('บันทึกรูปลักษณ์แล้ว');
  };
  const next = button('ไปเลือกอาวุธ →', 'btn small primary');
  next.onclick = () => { ctx.audio.play('uiConfirm'); ctx.go('weapon'); };
  right.append(reset, saveBtn, next);
  actions.append(back, right);
  panel.appendChild(actions);
  root.appendChild(panel);

  let raf = 0;
  const draw = (time: number) => {
    if (time - last > (previewState === 'run' ? 90 : 260)) {
      last = time;
      frame = (frame + 1) % Math.max(1, FRAME_COUNTS[previewState]);
    }
    pctx.clearRect(0, 0, 160, 200);
    pctx.imageSmoothingEnabled = false;
    drawCharacterFrame(pctx, playerSpec(appearance()), previewState, frame, 80, 184, 4);
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);

  return { el: root, dispose: () => cancelAnimationFrame(raf) };
}
