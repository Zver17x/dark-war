import { TOTAL_STAGES } from '../../game/config/constants';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

export function createMainMenuScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const save = ctx.save.get();
  const completed = Object.values(save.stages).filter((s) => s.completed).length;
  const totalStars = Object.values(save.stages).reduce((n, s) => n + s.bestStars, 0);

  root.innerHTML = `
    <div class="logo" style="margin-bottom: 24px">
      <div class="dark">DARK WAR</div>
      <div class="war">PIXEL ASSAULT</div>
      <div class="sub">แคมเปญเซกเตอร์ // V1.0</div>
    </div>
    <div class="row" style="gap:8px;margin-bottom:18px">
      <span class="tag ok">ด่าน ${completed}/${TOTAL_STAGES}</span>
      <span class="tag warn">ดาว ${totalStars}/${TOTAL_STAGES * 3}</span>
      <span class="tag">คะแนนรวมสูงสุด ${save.totalCampaignScore}</span>
    </div>
  `;

  const stack = el('div', 'menu-stack');
  const newCampaign = button('เริ่มแคมเปญใหม่', 'btn primary');
  newCampaign.onclick = () => {
    ctx.audio.play('uiConfirm');
    ctx.state.pendingStage = 1;
    ctx.go('difficulty');
  };

  const cont = button('ดำเนินการต่อ', 'btn');
  cont.onclick = () => {
    ctx.audio.play('uiConfirm');
    const target = Math.min(save.unlockedStage, Math.max(1, save.lastPlayedStage));
    ctx.state.pendingStage = target;
    ctx.state.selectedStage = target;
    ctx.go('weapon');
  };

  const stages = button('เลือกด่าน', 'btn');
  stages.onclick = () => { ctx.audio.play('ui'); ctx.go('campaign'); };

  const custom = button('ปรับแต่งตัวละคร', 'btn');
  custom.onclick = () => { ctx.audio.play('ui'); ctx.go('customize'); };

  const gunSkins = button('คลังสกินอาวุธ', 'btn');
  gunSkins.onclick = () => { ctx.audio.play('ui'); ctx.go('gunSkins'); };

  const tutorial = button(save.tutorialCompleted ? 'คู่มือฝึกปฏิบัติ (ทบทวน)' : 'เริ่มคู่มือฝึกปฏิบัติ', 'btn');
  tutorial.onclick = () => { ctx.audio.play('ui'); ctx.go('tutorial'); };

  const achievements = button('เกียรติยศ', 'btn');
  achievements.onclick = () => { ctx.audio.play('ui'); ctx.go('achievements'); };

  const settings = button('ตั้งค่า', 'btn');
  settings.onclick = () => { ctx.audio.play('ui'); ctx.go('settings'); };

  const exit = button('ออกจากเกม', 'btn danger');
  exit.onclick = () => {
    ctx.audio.play('ui');
    ctx.modal({
      title: 'ออกจากเซสชัน',
      message: 'ความคืบหน้าทั้งหมดบันทึกไว้ในเบราว์เซอร์นี้แล้ว ต้องการปิดแท็บเกมตอนนี้หรือไม่?',
      confirmLabel: 'ปิดแท็บ',
      danger: true,
      onConfirm: () => {
        window.close();
        window.setTimeout(() => ctx.toast('เบราว์เซอร์ไม่อนุญาตให้ปิดแท็บ — ความคืบหน้าบันทึกไว้แล้ว'), 250);
      },
    });
  };

  stack.append(newCampaign, cont, stages, custom, gunSkins, achievements, tutorial, settings, exit);
  root.appendChild(stack);
  return { el: root };
}
