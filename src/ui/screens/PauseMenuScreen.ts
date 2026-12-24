import { button, el, type ScreenView, type UIContext } from '../UIContext';

export function createPauseMenuScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel');
  panel.style.width = 'min(340px, 86vw)';
  panel.innerHTML = `<h2 class="panel-title">หยุดภารกิจชั่วคราว</h2>`;
  const stack = el('div', 'menu-stack');

  const resume = button('เล่นต่อ', 'btn primary');
  resume.onclick = () => { ctx.audio.play('uiConfirm'); ctx.go('game'); };

  const restart = button('เริ่มด่านใหม่', 'btn');
  restart.onclick = () => {
    ctx.audio.play('uiConfirm');
    ctx.startStage(ctx.state.pendingStage);
  };

  const settings = button('ตั้งค่า', 'btn');
  settings.onclick = () => { ctx.audio.play('ui'); ctx.go('settings'); };

  const main = button('กลับเมนูหลัก', 'btn danger');
  main.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };

  stack.append(resume, restart, settings, main);
  panel.appendChild(stack);
  root.appendChild(panel);
  return { el: root };
}
