import { STAGES } from '../../game/data/stages';
import { DIFFICULTIES } from '../../game/data/difficulties';
import { button, el, formatTime, starsMarkup, type ScreenView, type UIContext } from '../UIContext';

export function createResultScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area');
  panel.style.width = 'min(560px, 94vw)';
  const r = ctx.state.lastResult!;
  const stage = STAGES[r.stageNumber - 1];
  panel.innerHTML = `
    <h2 class="panel-title" style="text-align:center">${r.isCampaignComplete ? 'ผ่านแคมเปญสำเร็จ' : 'ผ่านด่านสำเร็จ'}</h2>
    <div style="text-align:center;margin-bottom:12px">
      <div class="pixel" style="color:var(--olive-bright)">ด่าน ${r.stageNumber} — ${r.stageName}</div>
      <div style="font-size:34px;margin:8px 0">${starsMarkup(r.stars)}</div>
      <div class="muted" style="font-size:12px">2★ ≥ ${r.starThresholds[0].toLocaleString()} · 3★ ≥ ${r.starThresholds[1].toLocaleString()}</div>
    </div>
    <div class="grid" style="gap:5px;margin-bottom:14px">
      <div class="row between"><span class="muted">คะแนนรวม</span><span class="pixel" style="color:var(--amber);font-size:17px">${r.score.toLocaleString()}</span></div>
      <div class="row between"><span class="muted">เวลาที่ใช้</span><span class="pixel">${formatTime(r.timeUsed)}</span></div>
      <div class="row between"><span class="muted">กำจัดศัตรูได้</span><span class="pixel">${r.enemiesDefeated}</span></div>
      <div class="row between"><span class="muted">ความเสียหายที่ได้รับ</span><span class="pixel">${Math.round(r.damageReceived)}</span></div>
      <div class="row between"><span class="muted">ชีวิตคงเหลือ</span><span class="pixel">${r.remainingLives} / 3</span></div>
      <div class="row between"><span class="muted">ระดับความยาก</span><span class="pixel">${DIFFICULTIES[r.difficulty].name}</span></div>
    </div>
    <div class="col" style="gap:5px;margin-bottom:14px">
      ${r.newHighScore ? '<span class="tag warn" style="text-align:center">คะแนนสูงสุดใหม่!</span>' : ''}
      ${r.newStageUnlocked ? `<span class="tag ok" style="text-align:center">ปลดล็อกด่าน ${r.newStageUnlocked} — ${STAGES[r.newStageUnlocked - 1].name}</span>` : ''}
      ${r.isCampaignComplete ? `<div class="panel" style="border-color:var(--olive-bright);text-align:center"><div class="muted">${stage.outro}</div></div>` : ''}
    </div>
  `;

  const actions = el('div', 'row');
  actions.style.flexWrap = 'wrap';
  actions.style.justifyContent = 'center';
  if (r.newStageUnlocked) {
    const next = button(`ด่านถัดไป (${r.newStageUnlocked}) →`, 'btn primary');
    next.onclick = () => {
      ctx.audio.play('uiConfirm');
      ctx.state.pendingStage = r.newStageUnlocked!;
      ctx.go('customize');
    };
    actions.appendChild(next);
  }
  const replay = button('เล่นด่านซ้ำ', 'btn');
  replay.onclick = () => { ctx.audio.play('uiConfirm'); ctx.state.pendingStage = r.stageNumber; ctx.go('weapon'); };
  const main = button('กลับเมนูหลัก', 'btn');
  main.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };
  actions.append(replay, main);
  panel.appendChild(actions);
  root.appendChild(panel);
  return { el: root };
}
