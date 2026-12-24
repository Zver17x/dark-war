import { STAGES } from '../../game/data/stages';
import { DIFFICULTIES } from '../../game/data/difficulties';
import { STARTING_SKINS, skinForWeapon } from '../../game/data/gunSkins';
import { WEAPONS } from '../../game/data/weapons';
import { drawWeapon } from '../../game/assets/PixelArt';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

export function createBriefingScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area'); panel.style.width = 'min(820px, 95vw)'; panel.style.maxHeight = '94vh';
  const stage = STAGES[Math.max(0, Math.min(STAGES.length - 1, ctx.state.pendingStage - 1))];
  const difficulty = DIFFICULTIES[ctx.save.get().selectedDifficulty];
  const weapon = ctx.save.get().selectedWeapon;
  const briefingSkin = ctx.save.get().gunSkins.autoRandom
    ? ctx.save.randomGunSkin(weapon)
    : ctx.save.get().gunSkins.selected[weapon] ?? STARTING_SKINS[weapon];
  if (ctx.save.get().gunSkins.autoRandom) ctx.save.selectGunSkin(weapon, briefingSkin);
  const skinDef = skinForWeapon(briefingSkin, weapon)!;
  const color = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  const boss = stage.enemies.find((e) => e.boss);
  panel.innerHTML = `<div class="tag warn">MISSION BRIEFING // SECTOR ${String(stage.number).padStart(2, '0')}</div>
    <h2 class="panel-title">${stage.name}</h2>
    <canvas id="briefing-scene" width="640" height="120" aria-label="ภาพตัวอย่างพื้นที่ภารกิจ" style="display:block;width:100%;height:120px;margin:10px 0;border:1px solid var(--line-bright);image-rendering:pixelated;background:${color(stage.palette.skyTop)}"></canvas>
    <div class="pixel" style="color:${color(stage.palette.accent)};margin:-4px 0 8px">${stage.subtitle}</div>
    <div class="row panel" style="padding:8px;margin:8px 0"><canvas id="briefing-gun" width="180" height="72" style="width:180px;height:72px;image-rendering:pixelated;background:#0b100d"></canvas><div><div class="pixel">อาวุธที่ติดตั้ง: ${WEAPONS[weapon].name}</div><div class="muted">สกิน: ${skinDef.name} · ${ctx.save.get().gunSkins.autoRandom ? 'สุ่มอัตโนมัติสำหรับภารกิจนี้' : 'คงสกินที่เลือกไว้'}</div><div class="muted">สกินมีผลเฉพาะรูปลักษณ์ ไม่มีผลต่อค่าสถานะ</div></div></div>
    <p>${stage.briefing}</p>
    <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px">
      <div class="panel"><div class="pixel" style="color:var(--olive-bright)">เป้าหมาย</div><div class="muted">${stage.objectives.map((o) => `• ${o.label} (${o.target})`).join('<br>')}</div></div>
      <div class="panel"><div class="pixel" style="color:var(--olive-bright)">ข่าวกรอง</div><div class="muted">ความยาก: ${difficulty.name}<br>เวลาเป้าหมาย: ${stage.parTime} วินาที<br>อุปสรรค: ${stage.movingPlatforms.length ? 'แพลตฟอร์มเคลื่อนที่และพื้นที่สูง' : 'สิ่งกำบังและแนวลาดตระเวน'}</div></div>
      ${boss ? `<div class="panel"><div class="pixel" style="color:var(--red)">ภัยคุกคามระดับบอส</div><div class="muted">ตรวจพบ ${boss.kind.replaceAll('_', ' ')} บริเวณแนวหน้า — เตรียมอาวุธและหลบการโจมตีพิเศษ</div></div>` : ''}
    </div>`;
  const backdrop = panel.querySelector('#briefing-scene') as HTMLCanvasElement;
  const art = backdrop.getContext('2d')!;
  art.imageSmoothingEnabled = false;
  const sky = art.createLinearGradient(0, 0, 0, backdrop.height);
  sky.addColorStop(0, color(stage.palette.skyTop));
  sky.addColorStop(1, color(stage.palette.skyBottom));
  art.fillStyle = sky; art.fillRect(0, 0, backdrop.width, backdrop.height);
  const seed = stage.number * 41;
  for (let i = 0; i < 16; i++) {
    const x = i * 44 - 8;
    const h = 20 + ((i * 29 + seed) % 45);
    art.fillStyle = i % 2 ? color(stage.palette.far) : color(stage.palette.mid);
    art.fillRect(x, 82 - h, 28 + (i % 3) * 5, h);
    art.fillStyle = color(stage.palette.accent);
    if (i % 4 === stage.number % 4) art.fillRect(x + 8, 86 - h, 3, 4);
  }
  for (const platform of stage.platforms.slice(1)) {
    const x = Math.round(platform.x / stage.width * backdrop.width);
    const y = Math.round(platform.y / 540 * backdrop.height);
    const w = Math.max(4, Math.round(platform.w / stage.width * backdrop.width));
    art.fillStyle = color(stage.palette.mid); art.fillRect(x, y, w, Math.max(2, Math.round(platform.h / 540 * backdrop.height)));
    art.fillStyle = color(stage.palette.accent); art.fillRect(x, y, w, 1);
  }
  for (const moving of stage.movingPlatforms) {
    const x = Math.round(moving.x / stage.width * backdrop.width);
    const y = Math.round(moving.y / 540 * backdrop.height);
    art.fillStyle = color(stage.palette.glow); art.fillRect(x, y, Math.max(5, Math.round(moving.w / stage.width * backdrop.width)), 2);
  }
  art.fillStyle = color(stage.palette.ground); art.fillRect(0, 101, backdrop.width, 19);
  art.fillStyle = color(stage.palette.accent); art.fillRect(0, 101, backdrop.width, 2);
  art.fillStyle = color(stage.palette.glow);
  art.fillRect(Math.round(stage.exitX / stage.width * backdrop.width), 91, 4, 10);
  const gunCanvas = panel.querySelector('#briefing-gun') as HTMLCanvasElement;
  const gunContext = gunCanvas.getContext('2d')!;
  gunContext.imageSmoothingEnabled = false;
  gunContext.save(); gunContext.translate(12, 30); drawWeapon(gunContext, weapon, 4, skinDef); gunContext.restore();
  const row = el('div', 'row between'); row.style.marginTop = '14px';
  const back = button('กลับเลือกอาวุธ', 'btn small'); back.onclick = () => { ctx.audio.play('ui'); ctx.go('weapon'); };
  const choose = button('เปลี่ยนอาวุธ', 'btn small'); choose.onclick = () => { ctx.audio.play('ui'); ctx.go('weapon'); };
  const start = button('เริ่มภารกิจ', 'btn primary'); start.onclick = () => { ctx.audio.play('uiConfirm'); ctx.startStage(stage.number); };
  row.append(back, choose, start); panel.appendChild(row); root.appendChild(panel);
  return { el: root };
}
