import { ALL_GUN_SKINS, GUN_SKINS, RARITY_COLORS, RARITY_LABELS, STARTING_SKINS } from '../../game/data/gunSkins';
import { WEAPONS, WEAPON_ORDER } from '../../game/data/weapons';
import type { SkinRarity, WeaponId } from '../../game/types';
import { drawWeapon } from '../../game/assets/PixelArt';
import { button, el, type ScreenView, type UIContext } from '../UIContext';

const UNLOCK_LABELS: Record<string, string> = {
  default: 'ปลดล็อกแล้วตั้งแต่เริ่มเกม',
  stage: 'ผ่านด่านที่กำหนด',
  hard: 'ผ่านด่านในระดับยาก',
  stars: 'ได้ 3 ดาวในด่านที่กำหนด',
};

export function createGunSkinScreen(ctx: UIContext): ScreenView {
  const root = el('div', 'screen');
  const panel = el('div', 'panel scroll-area');
  panel.style.width = 'min(1080px, 96vw)';
  panel.style.maxHeight = '94vh';
  panel.innerHTML = `
    <div class="row between"><div><h2 class="panel-title" style="border:0;margin:0;padding:0">คลังสกินอาวุธ</h2>
      <div class="muted" id="skin-progress"></div></div>
      <span class="tag warn">สกินเปลี่ยนรูปลักษณ์เท่านั้น</span></div>`;
  const controls = el('div', 'row');
  controls.style.flexWrap = 'wrap';
  controls.style.margin = '12px 0';
  const weaponSelect = el('select');
  for (const id of WEAPON_ORDER) {
    const o = el('option', '', WEAPONS[id].name); o.value = id; weaponSelect.appendChild(o);
  }
  weaponSelect.value = ctx.save.get().selectedWeapon;
  const raritySelect = el('select');
  const rarityOptions: [string, string][] = [['all', 'ทุกระดับ'], ['common', 'ทั่วไป'], ['uncommon', 'ไม่ธรรมดา'], ['rare', 'หายาก'], ['epic', 'มหากาพย์'], ['legendary', 'ตำนาน']];
  for (const [value, label] of rarityOptions) { const o = el('option', '', label); o.value = value; raritySelect.appendChild(o); }
  const search = el('input'); search.type = 'search'; search.placeholder = 'ค้นหาสกิน...'; search.setAttribute('aria-label', 'ค้นหาสกิน');
  search.style.maxWidth = '220px';
  const random = button('สุ่มสกินของฉัน', 'btn small');
  controls.append(el('span', 'muted pixel', 'อาวุธ'), weaponSelect, raritySelect, search, random);
  panel.appendChild(controls);

  const previewPanel = el('div', 'row between panel');
  previewPanel.style.padding = '10px';
  previewPanel.style.marginBottom = '12px';
  const preview = el('canvas'); preview.width = 180; preview.height = 72;
  preview.style.width = '180px'; preview.style.height = '72px'; preview.style.background = '#0b100d'; preview.style.imageRendering = 'pixelated';
  const previewContext = preview.getContext('2d')!; previewContext.imageSmoothingEnabled = false;
  const selectedInfo = el('div', 'col'); selectedInfo.id = 'skin-preview-info'; selectedInfo.style.flex = '1'; selectedInfo.style.marginLeft = '12px';
  const equip = button('ติดตั้งสกินนี้', 'btn primary');
  equip.id = 'skin-equip';
  previewPanel.append(preview, selectedInfo, equip);
  panel.appendChild(previewPanel);

  const grid = el('div', 'grid');
  grid.style.gridTemplateColumns = 'repeat(auto-fill, minmax(180px, 1fr))';
  panel.appendChild(grid);
  const actions = el('div', 'row between'); actions.style.marginTop = '12px';
  const back = button('กลับเมนูหลัก', 'btn small');
  back.textContent = ctx.state.previousScreen === 'weapon' ? 'กลับเลือกอาวุธ' : 'กลับเมนูหลัก';
  back.onclick = () => { ctx.audio.play('ui'); ctx.go(ctx.state.previousScreen === 'weapon' ? 'weapon' : 'mainMenu'); };
  const rightActions = el('div', 'row');
  const autoRandom = button('', 'btn small');
  autoRandom.onclick = () => {
    const data = ctx.save.get().gunSkins;
    ctx.save.save({ gunSkins: { ...data, autoRandom: !data.autoRandom } });
    render();
  };
  rightActions.appendChild(autoRandom);
  actions.append(back, rightActions);
  panel.appendChild(actions);
  root.appendChild(panel);

  let filterRarity: SkinRarity | 'all' = 'all';
  let pendingSkin = ctx.save.get().gunSkins.selected[weaponSelect.value as WeaponId]
    ?? STARTING_SKINS[weaponSelect.value as WeaponId];
  let rollingTimer = 0;

  const renderPreview = (skinId: string) => {
    const weapon = weaponSelect.value as WeaponId;
    const skin = GUN_SKINS[weapon].find((s) => s.id === skinId) ?? GUN_SKINS[weapon][0];
    previewContext.clearRect(0, 0, preview.width, preview.height);
    previewContext.fillStyle = '#0b100d'; previewContext.fillRect(0, 0, preview.width, preview.height);
    previewContext.save(); previewContext.translate(18, 24); drawWeapon(previewContext, weapon, 4, skin); previewContext.restore();
    const owned = ctx.save.get().gunSkins.owned.includes(skin.id);
    selectedInfo.innerHTML = `<div class="pixel" style="font-size:15px;color:${RARITY_COLORS[skin.rarity]}">${skin.name}</div>
      <div class="muted">${WEAPONS[weapon].name} · ${skin.collection}</div>
      <div class="tag" style="color:${RARITY_COLORS[skin.rarity]};border-color:${RARITY_COLORS[skin.rarity]}">${RARITY_LABELS[skin.rarity]}</div>
      <div class="muted">${owned ? 'เป็นเจ้าของแล้ว' : unlockDescription(skin.unlock)}</div>`;
    equip.disabled = !owned;
    equip.textContent = owned && ctx.save.get().gunSkins.selected[weapon] === skin.id ? 'ติดตั้งอยู่' : 'ยืนยันและติดตั้ง';
    equip.classList.toggle('selected', owned && ctx.save.get().gunSkins.selected[weapon] === skin.id);
    equip.onclick = () => {
      if (!owned) return;
      ctx.save.selectGunSkin(weapon, skin.id);
      ctx.audio.play('uiConfirm');
      ctx.toast(`ติดตั้ง ${skin.name} แล้ว`);
      render();
    };
  };

  function unlockDescription(unlock: typeof ALL_GUN_SKINS[number]['unlock']): string {
    if (unlock.kind === 'default') return UNLOCK_LABELS.default;
    if (unlock.kind === 'stage') return `ปลดล็อกเมื่อผ่านด่าน ${unlock.stage}`;
    if (unlock.kind === 'hard') return `ปลดล็อกเมื่อผ่านด่าน ${unlock.stage} ระดับยาก`;
    if (unlock.kind === 'stars') return `ปลดล็อกเมื่อได้ 3 ดาวในด่าน ${unlock.stage}`;
    return 'ปลดล็อกเมื่อสำเร็จเกียรติยศนักล่าบอส';
  }

  const render = () => {
    const weapon = weaponSelect.value as WeaponId;
    const owned = ctx.save.get().gunSkins.owned;
    const weaponSkins = GUN_SKINS[weapon];
    const selected = ctx.save.get().gunSkins.selected[weapon] ?? STARTING_SKINS[weapon];
    if (!weaponSkins.some((s) => s.id === pendingSkin)) pendingSkin = selected;
    const ownedCount = ALL_GUN_SKINS.filter((s) => owned.includes(s.id)).length;
    const progress = panel.querySelector('#skin-progress')!;
    progress.textContent = `เป็นเจ้าของ ${ownedCount}/${ALL_GUN_SKINS.length} สกินทั้งหมด · ${owned.filter((id) => id.startsWith(`${weapon}_`)).length}/${weaponSkins.length} สำหรับอาวุธนี้`;
    autoRandom.textContent = `สุ่มอัตโนมัติ: ${ctx.save.get().gunSkins.autoRandom ? 'เปิด' : 'ปิด'}`;
    renderPreview(pendingSkin);
    grid.innerHTML = '';
    const query = search.value.trim().toLocaleLowerCase();
    const list = weaponSkins.filter((skin) => (filterRarity === 'all' || skin.rarity === filterRarity)
      && (!query || `${skin.name} ${skin.collection}`.toLocaleLowerCase().includes(query)));
    for (const skin of list) {
      const has = owned.includes(skin.id);
      const card = el('button', 'panel');
      card.type = 'button';
      card.style.cssText = `padding:8px;text-align:left;cursor:${has ? 'pointer' : 'not-allowed'};opacity:${has ? '1' : '.62'};border-color:${pendingSkin === skin.id ? RARITY_COLORS[skin.rarity] : 'var(--line)'}`;
      const swatch = el('canvas'); swatch.width = 150; swatch.height = 40; swatch.style.width = '100%'; swatch.style.height = '40px'; swatch.style.imageRendering = 'pixelated'; swatch.style.background = '#0b100d';
      const c = swatch.getContext('2d')!; c.imageSmoothingEnabled = false; c.save(); c.translate(8, 12); drawWeapon(c, weapon, 2, skin); c.restore();
      const title = el('div', 'pixel', skin.name); title.style.color = RARITY_COLORS[skin.rarity];
      const meta = el('div', 'muted', `${skin.collection} · ${RARITY_LABELS[skin.rarity]}`);
      const status = el('div', 'tag', has ? (selected === skin.id ? 'ติดตั้งอยู่' : 'เป็นเจ้าของ') : unlockDescription(skin.unlock));
      card.append(swatch, title, meta, status);
      card.onclick = () => { if (has) { pendingSkin = skin.id; ctx.audio.play('ui'); renderPreview(pendingSkin); render(); } };
      grid.appendChild(card);
    }
  };

  random.onclick = () => {
    const weapon = weaponSelect.value as WeaponId;
    const owned = ctx.save.get().gunSkins.owned.filter((id) => id.startsWith(`${weapon}_`));
    if (!owned.length) { ctx.toast('ยังไม่มีสกินสำหรับอาวุธนี้'); return; }
    if (rollingTimer) window.clearInterval(rollingTimer);
    random.disabled = true;
    let ticks = 0;
    rollingTimer = window.setInterval(() => {
      pendingSkin = owned[Math.floor(Math.random() * owned.length)];
      renderPreview(pendingSkin);
      ticks++;
      if (ticks >= 12) {
        window.clearInterval(rollingTimer); rollingTimer = 0;
        pendingSkin = ctx.save.randomGunSkin(weapon);
        random.disabled = false;
        render();
      }
    }, 65);
  };
  weaponSelect.onchange = () => { pendingSkin = ctx.save.get().gunSkins.selected[weaponSelect.value as WeaponId] ?? STARTING_SKINS[weaponSelect.value as WeaponId]; render(); };
  raritySelect.onchange = () => { filterRarity = raritySelect.value as SkinRarity | 'all'; render(); };
  search.oninput = render;
  render();
  return { el: root, dispose: () => { if (rollingTimer) window.clearInterval(rollingTimer); } };
}
