import { DIFFICULTIES, DIFFICULTY_ORDER } from '../../game/data/difficulties';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

export function createDifficultyScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel');
  panel.style.width = 'min(760px, 94vw)';
  panel.innerHTML = `<h2 class="panel-title">เลือกระดับความยาก</h2>
    <div class="muted" style="margin-bottom:14px">ระดับความยากส่งผลต่อพลังโจมตี พลังชีวิต ความเร็วในการตอบสนองของ AI ความก้าวร้าวของบอส และตัวคูณคะแนน</div>`;

  const grid = el('div', 'grid');
  grid.style.gridTemplateColumns = 'repeat(auto-fit, minmax(200px, 1fr))';
  for (const id of DIFFICULTY_ORDER) {
    const d = DIFFICULTIES[id];
    const card = el('div', 'panel');
    card.style.padding = '12px';
    card.innerHTML = `
      <div class="pixel" style="color:${id === 'easy' ? 'var(--olive-bright)' : id === 'normal' ? 'var(--amber)' : 'var(--red)'};font-size:15px;margin-bottom:6px">${d.name}</div>
      <div class="muted" style="font-size:12px;min-height:66px">${d.description}</div>
      <div class="muted pixel" style="margin:10px 0;font-size:10px">
        ความเสียหาย ×${d.enemyDamage} · เลือด ×${d.enemyHp} · อัตรายิง ×${d.enemyFireRate}<br/>
        คะแนน ×${d.scoreMultiplier}
      </div>
    `;
    const sel = button(ctx.save.get().selectedDifficulty === id ? 'เลือกแล้ว' : 'เลือก', 'btn small');
    if (ctx.save.get().selectedDifficulty === id) sel.classList.add('selected');
    sel.onclick = () => {
      ctx.audio.play('uiConfirm');
      ctx.save.save({ selectedDifficulty: id });
      ctx.refresh();
    };
    card.appendChild(sel);
    grid.appendChild(card);
  }
  panel.appendChild(grid);

  const actions = el('div', 'row between');
  actions.style.marginTop = '16px';
  const back = button('กลับเมนูหลัก', 'btn small');
  back.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };
  const next = button('เลือกด่าน →', 'btn primary');
  next.onclick = () => { ctx.audio.play('uiConfirm'); ctx.go('campaign'); };
  actions.append(back, next);
  panel.appendChild(actions);
  root.appendChild(panel);
  return { el: root };
}
