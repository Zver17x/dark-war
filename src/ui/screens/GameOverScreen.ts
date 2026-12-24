import { button, el, type ScreenView, type UIContext } from '../UIContext';

export function createGameOverScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel');
  panel.style.width = 'min(440px, 90vw)';
  panel.style.textAlign = 'center';
  const data = ctx.state.lastGameOver;
  panel.innerHTML = `
    <h2 class="panel-title" style="color:var(--red);text-align:center">ภารกิจล้มเหลว</h2>
    <div class="pixel" style="color:var(--muted);margin-bottom:16px">ด่าน ${data?.stageNumber ?? 1} // ปฏิบัติการไม่สำเร็จ</div>
    <div class="grid" style="text-align:left;gap:6px;margin-bottom:20px">
      <div class="row between"><span class="muted">คะแนน</span><span class="pixel" style="color:var(--amber)">${(data?.score ?? 0).toLocaleString()}</span></div>
      <div class="row between"><span class="muted">ใช้ชีวิตไปแล้ว</span><span class="pixel">${data?.livesUsed ?? 3} / 3</span></div>
      <div class="row between"><span class="muted">กำจัดศัตรูได้</span><span class="pixel">${data?.enemiesDefeated ?? 0}</span></div>
    </div>
  `;
  const stack = el('div', 'menu-stack');
  const retry = button('ลองด่านใหม่อีกครั้ง', 'btn primary');
  retry.onclick = () => { ctx.audio.play('uiConfirm'); ctx.startStage(ctx.state.pendingStage); };
  const main = button('กลับเมนูหลัก', 'btn');
  main.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };
  stack.append(retry, main);
  panel.appendChild(stack);
  root.appendChild(panel);
  return { el: root };
}
