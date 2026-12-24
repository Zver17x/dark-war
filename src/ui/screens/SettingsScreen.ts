import { DEFAULT_KEY_BINDINGS, DEFAULT_SETTINGS } from '../../game/data/defaults';
import type { KeyBindings, SettingsData } from '../../game/types';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

const KEY_LABELS: { id: keyof KeyBindings; label: string }[] = [
  { id: 'left', label: 'เดินซ้าย' },
  { id: 'right', label: 'เดินขวา' },
  { id: 'up', label: 'เล็งขึ้น' },
  { id: 'down', label: 'เล็งลง' },
  { id: 'jump', label: 'กระโดด' },
  { id: 'dodge', label: 'หลบ / พุ่ง' },
  { id: 'reload', label: 'รีโหลด' },
  { id: 'special', label: 'สกิลพิเศษ' },
  { id: 'pause', label: 'หยุดเกม' },
];

function keyDisplay(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code.replace('Left', ' L').replace('Right', ' R');
}

export function createSettingsScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area');
  panel.style.width = 'min(820px, 95vw)';
  panel.innerHTML = `<h2 class="panel-title">ตั้งค่า</h2>`;
  const s = () => ctx.save.get().settings;
  const patch = (p: Partial<SettingsData>) => {
    ctx.save.updateSettings(p);
    ctx.audio.setSettings(ctx.save.get().settings);
    ctx.input.setBindings(ctx.save.get().settings.keyBindings);
    ctx.applySettings();
  };

  const slider = (label: string, field: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'touchOpacity') => {
    const row = el('div', 'row between');
    row.style.marginBottom = '6px';
    const val = el('span', 'pixel', `${Math.round(s()[field] * 100)}%`);
    const input = el('input');
    input.type = 'range';
    input.min = '0';
    input.max = '1';
    input.step = '0.05';
    input.value = String(s()[field]);
    input.style.width = '55%';
    input.oninput = () => {
      patch({ [field]: Number(input.value) });
      val.textContent = `${Math.round(Number(input.value) * 100)}%`;
    };
    row.append(el('span', 'pixel', label), input, val);
    return row;
  };

  const audioSec = el('div', 'col');
  audioSec.style.marginBottom = '12px';
  audioSec.innerHTML = `<div class="muted pixel" style="color:var(--olive-bright)">เสียง</div>`;
  audioSec.append(slider('เสียงรวม', 'masterVolume'), slider('เสียงเพลง', 'musicVolume'), slider('เสียงเอฟเฟกต์', 'sfxVolume'));

  const videoSec = el('div', 'col');
  videoSec.style.marginBottom = '12px';
  videoSec.innerHTML = `<div class="muted pixel" style="color:var(--olive-bright)">กราฟิกและการแสดงผล</div>`;
  const videoRow = el('div', 'row');
  videoRow.style.flexWrap = 'wrap';
  const graphicsSel = el('select');
  for (const [v, l] of [['low', 'ต่ำ'], ['medium', 'กลาง'], ['high', 'สูง']] as const) {
    const o = el('option', '', l);
    o.value = v;
    graphicsSel.appendChild(o);
  }
  graphicsSel.value = s().graphics;
  graphicsSel.onchange = () => patch({ graphics: graphicsSel.value as SettingsData['graphics'] });

  const scalingSel = el('select');
  for (const [v, l] of [['fit', 'พอดีหน้าจอ'], ['fill', 'เต็มหน้าจอ'], ['crisp', 'คมชัด']] as const) {
    const o = el('option', '', l);
    o.value = v;
    scalingSel.appendChild(o);
  }
  scalingSel.value = s().scaling;
  scalingSel.onchange = () => patch({ scaling: scalingSel.value as SettingsData['scaling'] });

  const shake = button(`สั่นหน้าจอ: ${s().screenShake ? 'เปิด' : 'ปิด'}`, 'btn small');
  shake.onclick = () => {
    patch({ screenShake: !s().screenShake });
    shake.textContent = `สั่นหน้าจอ: ${s().screenShake ? 'เปิด' : 'ปิด'}`;
  };
  videoRow.append(el('span', 'muted pixel', 'กราฟิก'), graphicsSel, el('span', 'muted pixel', 'ขนาดภาพ'), scalingSel, shake);
  videoSec.appendChild(videoRow);

  const keySec = el('div', 'col');
  keySec.style.marginBottom = '12px';
  keySec.innerHTML = `<div class="muted pixel" style="color:var(--olive-bright)">กำหนดปุ่ม <span class="muted">— คลิกปุ่มแล้วกดปุ่มใหม่ (ESC เพื่อยกเลิก)</span></div>`;
  const keyGrid = el('div', 'grid');
  keyGrid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(165px, 1fr))';
  let listeningFor: keyof KeyBindings | null = null;
  const onKey = (e: KeyboardEvent) => {
    if (!listeningFor) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.code !== 'Escape') {
      const bindings = { ...s().keyBindings };
      for (const k of Object.keys(bindings) as (keyof KeyBindings)[]) {
        if (k !== listeningFor && bindings[k] === e.code) bindings[k] = bindings[listeningFor];
      }
      bindings[listeningFor] = e.code;
      patch({ keyBindings: bindings });
      ctx.audio.play('uiConfirm');
    }
    listeningFor = null;
    renderKeys();
  };
  window.addEventListener('keydown', onKey, true);
  const renderKeys = () => {
    keyGrid.innerHTML = '';
    for (const item of KEY_LABELS) {
      const row = el('div', 'row between');
      const k = button(keyDisplay(s().keyBindings[item.id]), 'btn small');
      k.style.minWidth = '64px';
      k.classList.toggle('selected', listeningFor === item.id);
      k.textContent = listeningFor === item.id ? 'กดปุ่ม...' : keyDisplay(s().keyBindings[item.id]);
      k.onclick = () => {
        ctx.audio.play('ui');
        listeningFor = item.id;
        renderKeys();
      };
      row.append(el('span', 'muted', item.label), k);
      keyGrid.appendChild(row);
    }
  };
  renderKeys();
  keySec.appendChild(keyGrid);

  const touchSec = el('div', 'col');
  touchSec.style.marginBottom = '12px';
  touchSec.innerHTML = `<div class="muted pixel" style="color:var(--olive-bright)">ปุ่มสัมผัส</div>`;
  const touchToggle = button(`ปุ่มสัมผัส: ${s().touchEnabled ? 'เปิด' : 'ปิด'}`, 'btn small');
  touchToggle.onclick = () => {
    patch({ touchEnabled: !s().touchEnabled });
    touchToggle.textContent = `ปุ่มสัมผัส: ${s().touchEnabled ? 'เปิด' : 'ปิด'}`;
  };
  const sizeSel = el('select');
  for (const [v, l] of [['0.75', 'เล็ก'], ['1', 'ปกติ'], ['1.25', 'ใหญ่']] as const) {
    const o = el('option', '', l);
    o.value = v;
    sizeSel.appendChild(o);
  }
  sizeSel.value = String(s().touchSize);
  sizeSel.onchange = () => patch({ touchSize: Number(sizeSel.value) });
  touchSec.append(touchToggle, slider('ความทึบ', 'touchOpacity'));
  const sizeRow = el('div', 'row');
  sizeRow.append(el('span', 'muted pixel', 'ขนาดปุ่ม'), sizeSel);
  touchSec.appendChild(sizeRow);

  panel.append(audioSec, videoSec, keySec, touchSec);

  const actions = el('div', 'row between');
  actions.style.marginTop = '14px';
  const back = button('กลับ', 'btn small');
  back.onclick = () => {
    ctx.audio.play('ui');
    ctx.go(ctx.state.previousScreen === 'pause' ? 'pause' : 'mainMenu');
  };
  const resetSettings = button('รีเซ็ตตั้งค่า', 'btn small');
  resetSettings.onclick = () => {
    ctx.audio.play('uiConfirm');
    patch({ ...DEFAULT_SETTINGS, keyBindings: { ...DEFAULT_KEY_BINDINGS } });
    ctx.refresh();
    ctx.toast('รีเซ็ตตั้งค่าเป็นค่าเริ่มต้นแล้ว');
  };
  const exportSave = button('ส่งออกเซฟ', 'btn small');
  exportSave.onclick = () => {
    ctx.audio.play('uiConfirm');
    const blob = new Blob([ctx.save.exportJson()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'dark-war-save.json';
    anchor.click();
    URL.revokeObjectURL(url);
    ctx.toast('ส่งออกไฟล์เซฟแล้ว');
  };
  const importSave = button('นำเข้าเซฟ', 'btn small');
  const fileInput = el('input');
  fileInput.type = 'file'; fileInput.accept = 'application/json,.json'; fileInput.hidden = true;
  fileInput.onchange = async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const preview = ctx.save.previewImport(text);
      ctx.modal({
        title: 'ยืนยันนำเข้าเซฟ',
        message: `ไฟล์นี้มีด่านปลดล็อก ${preview.unlockedStage}/5, คะแนน ${preview.totalCampaignScore.toLocaleString()} และสกิน ${preview.gunSkins.owned.length} แบบ ต้องการแทนที่ข้อมูลปัจจุบันหรือไม่?`,
        confirmLabel: 'นำเข้าและเขียนทับ',
        danger: true,
        onConfirm: () => {
          try {
            ctx.save.importJson(text);
            ctx.audio.setSettings(ctx.save.get().settings);
            ctx.input.setBindings(ctx.save.get().settings.keyBindings);
            ctx.applySettings();
            ctx.toast('นำเข้าไฟล์เซฟเรียบร้อยแล้ว');
            ctx.refresh();
          } catch (error) {
            ctx.toast(error instanceof Error ? error.message : 'ไฟล์เซฟไม่ถูกต้อง');
          }
        },
      });
    } catch (error) {
      ctx.toast(error instanceof Error ? error.message : 'อ่านไฟล์เซฟไม่สำเร็จ');
    } finally {
      fileInput.value = '';
    }
  };
  importSave.onclick = () => { ctx.audio.play('ui'); fileInput.click(); };
  const resetSave = button('ลบข้อมูลเซฟ', 'btn small danger');
  resetSave.onclick = () => {
    ctx.modal({
      title: 'ลบข้อมูลเซฟ',
      message: 'ต้องการลบความคืบหน้า คะแนน ดาว รูปลักษณ์ และตั้งค่าทั้งหมดหรือไม่?',
      confirmLabel: 'ลบทั้งหมด',
      danger: true,
      onConfirm: () => {
        ctx.save.reset();
        ctx.audio.setSettings(ctx.save.get().settings);
        ctx.input.setBindings(ctx.save.get().settings.keyBindings);
        ctx.applySettings();
        ctx.refresh();
        ctx.toast('ลบข้อมูลเซฟเรียบร้อยแล้ว');
        ctx.go('mainMenu');
      },
    });
  };
  const right = el('div', 'row');
  right.append(resetSettings, exportSave, importSave, resetSave);
  actions.append(back, right);
  panel.appendChild(fileInput);
  panel.appendChild(actions);
  root.appendChild(panel);
  return { el: root, dispose: () => window.removeEventListener('keydown', onKey, true) };
}
