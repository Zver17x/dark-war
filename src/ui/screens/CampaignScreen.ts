import { STAGES } from '../../game/data/stages';
import { DIFFICULTIES } from '../../game/data/difficulties';
import { button, el, formatTime, starsMarkup, type ScreenView, type UIContext } from '../UIContext';

export function createCampaignScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const save = ctx.save.get();
  const panel = el('div', 'panel scroll-area');
  panel.style.width = 'min(780px, 94vw)';

  const head = el('div', 'row between');
  head.style.marginBottom = '12px';
  head.innerHTML = `
    <div>
      <h2 class="panel-title" style="border:none;margin:0;padding:0">แคมเปญ // เลือกด่าน</h2>
      <div class="muted">ปลดล็อกแล้ว ${save.unlockedStage}/${STAGES.length} · ระดับความยาก: ${DIFFICULTIES[save.selectedDifficulty].name}</div>
    </div>
  `;
  const diffBtn = button(`ความยาก: ${DIFFICULTIES[save.selectedDifficulty].name}`, 'btn small');
  diffBtn.onclick = () => { ctx.audio.play('ui'); ctx.go('difficulty'); };
  head.appendChild(diffBtn);
  panel.appendChild(head);

  const grid = el('div', 'grid');
  grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(320px, 1fr))';

  for (const stage of STAGES) {
    const unlocked = stage.number <= save.unlockedStage;
    const rec = save.stages[stage.number];
    const card = el('div', 'panel');
    card.style.padding = '12px 14px';
    card.style.opacity = unlocked ? '1' : '0.55';
    const statusTag = !unlocked
      ? '<span class="tag lock">ล็อก</span>'
      : rec?.completed
        ? '<span class="tag ok">ผ่านแล้ว</span>'
        : '<span class="tag warn">พร้อมเล่น</span>';
    card.innerHTML = `
      <div class="row between" style="margin-bottom:6px">
        <span class="pixel" style="color:var(--olive-bright)">ด่าน ${String(stage.number).padStart(2, '0')}</span>
        ${statusTag}
      </div>
      <div style="font-weight:700;font-size:16px;margin-bottom:3px">${stage.name}</div>
      <div class="muted" style="font-size:12px;margin-bottom:8px">${stage.subtitle}</div>
      <div class="row between" style="font-size:12px">
        <div>${unlocked ? starsMarkup(rec?.bestStars ?? 0) : '★★★'}</div>
        <div class="muted pixel">${unlocked && rec?.completed ? `สูงสุด ${rec.bestScore} · ${formatTime(rec.bestTime ?? 0)}` : '--'}</div>
      </div>
    `;
    if (unlocked) {
      const play = button(rec?.completed ? 'เล่นซ้ำ' : 'ออกปฏิบัติการ', 'btn small primary');
      play.style.marginTop = '10px';
      play.onclick = () => {
        ctx.audio.play('uiConfirm');
        ctx.state.pendingStage = stage.number;
        ctx.state.selectedStage = stage.number;
        ctx.go('customize');
      };
      card.appendChild(play);
    }
    grid.appendChild(card);
  }
  panel.appendChild(grid);

  const actions = el('div', 'row between');
  actions.style.marginTop = '14px';
  const back = button('กลับเมนูหลัก', 'btn small');
  back.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };
  const reset = button('ลบข้อมูลเซฟ', 'btn small danger');
  reset.onclick = () => {
    ctx.audio.play('ui');
    ctx.modal({
      title: 'ลบข้อมูลเซฟ',
      message: 'การดำเนินการนี้จะลบด่านที่ปลดล็อก คะแนน ดาว รูปตัวละคร และตั้งค่าทั้งหมดอย่างถาวร ต้องการดำเนินการต่อหรือไม่?',
      confirmLabel: 'ลบข้อมูลทั้งหมด',
      danger: true,
      onConfirm: () => {
        ctx.save.reset();
        const s = ctx.save.get();
        ctx.audio.setSettings(s.settings);
        ctx.refresh();
        ctx.toast('ลบข้อมูลเซฟเรียบร้อยแล้ว');
        ctx.go('mainMenu');
      },
    });
  };
  actions.append(back, reset);
  panel.appendChild(actions);
  root.appendChild(panel);
  return { el: root };
}
