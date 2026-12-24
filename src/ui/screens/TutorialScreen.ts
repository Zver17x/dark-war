import { WEAPONS, WEAPON_ORDER } from '../../game/data/weapons';
import type { WeaponId } from '../../game/types';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

interface Lesson { id: string; title: string; instruction: string; keys: string[]; touch: string; }
const LESSONS: Lesson[] = [
  { id: 'move', title: '1. เคลื่อนที่', instruction: 'กด A หรือ D เพื่อเดินไปทางซ้าย/ขวา', keys: ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight'], touch: 'ลากจอยเสมือนด้านซ้าย' },
  { id: 'jump', title: '2. กระโดด', instruction: 'กด Space เพื่อกระโดดข้ามสิ่งกีดขวาง', keys: ['Space'], touch: 'แตะปุ่มกระโดด' },
  { id: 'aim', title: '3. เล็ง', instruction: 'ขยับเมาส์เพื่อเล็ง ปืนจะหันตามตำแหน่งเป้าหมาย', keys: ['KeyW', 'KeyS', 'ArrowUp', 'ArrowDown'], touch: 'ลากนิ้วบริเวณปุ่มยิงเพื่อเล็ง' },
  { id: 'shoot', title: '4. ยิง', instruction: 'คลิกซ้ายค้างเพื่อยิงต่อเนื่องตามอัตราของอาวุธ', keys: [], touch: 'กดปุ่มยิงค้าง' },
  { id: 'dodge', title: '5. หลบ', instruction: 'กด Shift เพื่อพุ่งหลบช่วงสั้น ๆ และได้อมตะชั่วครู่', keys: ['ShiftLeft', 'ShiftRight'], touch: 'แตะปุ่มหลบ' },
  { id: 'reload', title: '6. รีโหลด', instruction: 'กด R เพื่อรีโหลดก่อนกระสุนหมด', keys: ['KeyR'], touch: 'แตะปุ่มรีโหลด' },
  { id: 'special', title: '7. สกิลพิเศษ', instruction: 'กด E เมื่อแถบสกิลพร้อมใช้งาน', keys: ['KeyE'], touch: 'แตะปุ่มสกิลพิเศษ' },
  { id: 'weapon', title: '8. เลือกอาวุธ', instruction: 'เลือกอาวุธก่อนออกภารกิจ อาวุธแต่ละชนิดมีรูปแบบกระสุนและจังหวะยิงต่างกัน', keys: [], touch: 'ทดลองเลือกอาวุธจากรายการด้านล่าง' },
  { id: 'objective', title: '9. เป้าหมายภารกิจ', instruction: 'ติดตาม HUD: กำจัดศัตรู/ทำลายเป้าหมาย แล้วเดินทางไปยังประตูทางออก', keys: [], touch: 'แตะปุ่มเพื่อยืนยันว่าเข้าใจเป้าหมาย' },
];

export function createTutorialScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area'); panel.style.width = 'min(760px, 95vw)'; panel.style.maxHeight = '94vh';
  panel.innerHTML = `<h2 class="panel-title">คู่มือฝึกปฏิบัติ // TUTORIAL</h2><div class="muted" style="margin-bottom:10px">ทำตามคำสั่งด้วยคีย์บอร์ด/เมาส์ หรือแตะปุ่มทดลองบนจอ ระบบจะบันทึกว่าเรียนแล้ว</div>`;
  const status = el('div', 'tag ok');
  const title = el('h3', 'pixel');
  const instruction = el('div', 'muted');
  const touchHint = el('div', 'tag');
  const controls = el('div', 'row'); controls.style.flexWrap = 'wrap';
  const weaponSelect = el('select');
  for (const id of WEAPON_ORDER) { const opt = el('option', '', WEAPONS[id].name); opt.value = id; weaponSelect.appendChild(opt); }
  weaponSelect.value = ctx.save.get().selectedWeapon;
  const confirmLesson = button('ยืนยันเป้าหมาย', 'btn small');
  const steps = el('div', 'grid'); steps.style.gridTemplateColumns = 'repeat(auto-fit,minmax(180px,1fr))';
  const back = button('กลับเมนูหลัก', 'btn small');
  const skip = button('ข้ามบทเรียน', 'btn danger');
  const complete = button('จบบทเรียน', 'btn primary');
  const done = new Set<string>();
  let current = 0;

  const mark = (id: string) => { done.add(id); render(); };
  const render = () => {
    const lesson = LESSONS[current];
    status.textContent = `บทเรียน ${current + 1}/${LESSONS.length} · สำเร็จ ${done.size}/${LESSONS.length}`;
    title.textContent = lesson.title;
    instruction.textContent = lesson.instruction;
    touchHint.textContent = `ระบบสัมผัส: ${lesson.touch}`;
    weaponSelect.hidden = lesson.id !== 'weapon';
    confirmLesson.hidden = !['weapon', 'objective'].includes(lesson.id);
    confirmLesson.textContent = lesson.id === 'weapon' ? 'บันทึกอาวุธทดลอง' : 'ฉันเข้าใจเป้าหมาย';
    steps.innerHTML = '';
    for (let i = 0; i < LESSONS.length; i++) {
      const b = button(`${done.has(LESSONS[i].id) ? '✓' : '○'} ${LESSONS[i].title}`, 'btn small');
      b.classList.toggle('selected', i === current); b.onclick = () => { current = i; render(); };
      steps.appendChild(b);
    }
    complete.disabled = done.size < LESSONS.length;
  };
  const onKey = (e: KeyboardEvent) => {
    const lesson = LESSONS[current];
    if (lesson.keys.includes(e.code)) { done.add(lesson.id); render(); }
  };
  const onMove = () => { if (LESSONS[current].id === 'aim') { done.add('aim'); render(); } };
  const onPointer = () => { if (LESSONS[current].id === 'shoot') { done.add('shoot'); render(); } };
  window.addEventListener('keydown', onKey, true);
  window.addEventListener('mousemove', onMove, { once: false });
  window.addEventListener('pointerdown', onPointer, true);
  confirmLesson.onclick = () => {
    if (LESSONS[current].id === 'weapon') ctx.save.save({ selectedWeapon: weaponSelect.value as WeaponId });
    mark(LESSONS[current].id);
  };
  const finish = () => { ctx.save.markTutorialCompleted(); ctx.toast('คู่มือฝึกปฏิบัติเสร็จสมบูรณ์'); ctx.go('mainMenu'); };
  complete.onclick = finish;
  skip.onclick = () => ctx.modal({ title: 'ข้ามบทเรียน?', message: 'สถานะบทเรียนจะถูกบันทึกว่าเสร็จแล้ว คุณสามารถเปิดคู่มือจากเมนูหลักได้ทุกเมื่อ', confirmLabel: 'ข้ามและบันทึก', onConfirm: finish });
  back.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };
  controls.append(weaponSelect, confirmLesson);
  panel.append(status, title, instruction, touchHint, controls, steps);
  const actions = el('div', 'row between'); actions.style.marginTop = '14px'; actions.append(back, skip, complete); panel.appendChild(actions);
  root.appendChild(panel); render();
  return { el: root, dispose: () => {
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('mousemove', onMove);
    window.removeEventListener('pointerdown', onPointer, true);
  } };
}
