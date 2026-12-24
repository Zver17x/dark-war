import { ACHIEVEMENTS } from '../../game/data/achievements';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

export function createAchievementScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area'); panel.style.width = 'min(900px, 95vw)'; panel.style.maxHeight = '94vh';
  const unlocked = ACHIEVEMENTS.filter((a) => Boolean(ctx.save.get().achievements[a.id]?.unlockedAt)).length;
  panel.innerHTML = `<h2 class="panel-title">เกียรติยศ // ACHIEVEMENTS</h2><div class="muted" style="margin-bottom:12px">ปลดล็อกแล้ว ${unlocked}/${ACHIEVEMENTS.length} · บันทึกในเซฟเกม</div>`;
  const grid = el('div', 'grid'); grid.style.gridTemplateColumns = 'repeat(auto-fit,minmax(250px,1fr))';
  for (const achievement of ACHIEVEMENTS) {
    const record = ctx.save.get().achievements[achievement.id];
    const isUnlocked = Boolean(record?.unlockedAt);
    const card = el('div', 'panel'); card.style.padding = '12px';
    card.style.borderColor = isUnlocked ? 'var(--olive-bright)' : 'var(--line)';
    const date = record?.unlockedAt ? new Date(record.unlockedAt).toLocaleDateString('th-TH') : '';
    card.innerHTML = `<div class="row" style="gap:10px"><span class="pixel" style="font-size:24px;color:${isUnlocked ? 'var(--amber)' : 'var(--muted)'}">${isUnlocked ? achievement.icon : '▧'}</span><div><div class="pixel">${isUnlocked ? achievement.name : '???'}</div><div class="muted">${achievement.description}</div></div></div>
      <div class="muted" style="margin-top:8px">ความคืบหน้า ${Math.min(record?.progress ?? 0, achievement.goal)}/${achievement.goal}${date ? ` · ปลดล็อก ${date}` : ''}</div>
      ${achievement.reward ? `<div class="tag warn" style="margin-top:6px">รางวัล: ${achievement.reward}</div>` : ''}`;
    grid.appendChild(card);
  }
  panel.appendChild(grid);
  const back = button('กลับเมนูหลัก', 'btn small'); back.onclick = () => { ctx.audio.play('ui'); ctx.go('mainMenu'); };
  panel.appendChild(back); root.appendChild(panel);
  return { el: root };
}
