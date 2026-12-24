import { assert, attachErrorCollector, launchBrowser, startServer } from './browser.mjs';

const server = await startServer(4173);
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = attachErrorCollector(page);
  await page.goto(server.url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#game-root canvas');
  await page.waitForTimeout(500);

  const clickBtn = async (text) => {
    const loc = page.locator('button', { hasText: text }).first();
    await loc.waitFor({ state: 'visible' });
    await loc.click();
    await page.waitForTimeout(120);
  };

  // Main Menu -> Difficulty
  await clickBtn('เริ่มแคมเปญใหม่');
  assert((await page.textContent('.panel-title')).includes('เลือกระดับความยาก'), 'Difficulty screen opened');
  await page.locator('.grid > .panel', { hasText: 'ไฟดับ' }).locator('button').click();
  await page.waitForTimeout(150);
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('dark_war_pixel_assault_save')).selectedDifficulty === 'hard'), 'Difficulty saved');
  await page.locator('.grid > .panel', { hasText: 'ผ่านศึก' }).locator('button').click();

  // -> Campaign
  await clickBtn('เลือกด่าน');
  assert((await page.textContent('.panel-title')).includes('แคมเปญ // เลือกด่าน'), 'Campaign screen opened');
  const locked = await page.locator('.tag.lock').count();
  assert(locked === 4, `Only stage 1 unlocked initially, got ${locked} locked`);

  // -> Customize
  await clickBtn('ออกปฏิบัติการ');
  assert((await page.textContent('.panel-title')).includes('ปรับแต่งตัวละคร'), 'Customize screen opened');
  const beforeColor = await page.evaluate(() => JSON.parse(localStorage.getItem('dark_war_pixel_assault_save')).appearance.uniform);
  await page.locator('button[title="เทาอ่อน"]').click();
  await page.waitForTimeout(150);
  const afterColor = await page.evaluate(() => JSON.parse(localStorage.getItem('dark_war_pixel_assault_save')).appearance.uniform);
  assert(beforeColor !== afterColor, 'Appearance changed and persisted');
  await clickBtn('บันทึก');
  await clickBtn('ไปเลือกอาวุธ');

  // -> Weapon
  assert((await page.textContent('.panel-title')).includes('เลือกอาวุธ'), 'Weapon screen opened');
  await page.locator('[data-weapon="cannon"] button').click();
  await page.waitForTimeout(120);
  assert(await page.evaluate(() => JSON.parse(localStorage.getItem('dark_war_pixel_assault_save')).selectedWeapon === 'cannon'), 'Weapon saved');
  await clickBtn('ยืนยันและออกปฏิบัติการ');
  assert((await page.textContent('.screen.active .panel-title')).includes('ชานเมืองร้าง'), 'Mission briefing shown before deployment');
  assert(await page.locator('#briefing-scene').count() === 1, 'Briefing includes a generated stage preview');
  await clickBtn('เริ่มภารกิจ');
  await page.waitForTimeout(700);

  const state0 = await page.evaluate(() => window.__DARK_WAR__.getScene()?.getDebugState());
  if (!state0) console.log('DIAGNOSTIC ERRORS:', errors, 'SCENES:', await page.evaluate(() => window.__DARK_WAR__.phaser.scene.getScenes(true).map(s => s.scene.key)));
  assert(state0 && state0.stage === 1, `GameScene running stage 1: ${JSON.stringify(state0)}`);
  assert(await page.locator('#hud.active').count() === 1, 'HUD active');
  assert((await page.textContent('#hud-marker')).includes('▶'), 'Objective marker points toward the next hostile/objective');
  const appearanceApplied = await page.evaluate(() => {
    const app = window.__DARK_WAR__;
    const scene = app.getScene();
    const color = app.save.get().appearance.uniform.match(/[0-9a-f]{2}/gi).map((v) => parseInt(v, 16));
    const canvas = scene.textures.get('player_idle_0').getSourceImage();
    const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === color[0] && pixels[i + 1] === color[1] && pixels[i + 2] === color[2] && pixels[i + 3] > 0) return true;
    }
    return false;
  });
  assert(appearanceApplied, 'Selected uniform color is present in the actual gameplay player texture');

  // Movement
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  const state1 = await page.evaluate(() => window.__DARK_WAR__.getScene()?.getDebugState());
  assert(state1.playerX > state0.playerX + 40, `Player moved right: ${state0.playerX} -> ${state1.playerX}`);

  // Jump
  await page.keyboard.press('Space');
  await page.waitForTimeout(120);
  const jumpY = await page.evaluate(() => window.__DARK_WAR__.getScene().player.y);
  assert(jumpY < 455, `Player jumped: y=${jumpY}`);
  await page.waitForTimeout(600);

  // Shoot with mouse aim
  const ammoBefore = await page.evaluate(() => window.__DARK_WAR__.getScene().getDebugState().ammo);
  await page.mouse.move(900, 400);
  await page.mouse.down();
  await page.waitForTimeout(350);
  await page.mouse.up();
  const ammoAfter = await page.evaluate(() => window.__DARK_WAR__.getScene().getDebugState().ammo);
  assert(ammoAfter < ammoBefore, `Shots fired: ammo ${ammoBefore} -> ${ammoAfter}`);

  // Reload
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(2100);
  const ammoReloaded = await page.evaluate(() => window.__DARK_WAR__.getScene().getDebugState().ammo);
  assert(ammoReloaded === ammoBefore, `Reload refilled: ${ammoReloaded} (expected ${ammoBefore})`);

  // Dodge + Special
  await page.keyboard.press('ShiftLeft');
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(250);

  // Pause & Resume
  await page.keyboard.press('Escape');
  await page.waitForTimeout(250);
  assert((await page.textContent('.panel-title')).includes('หยุดภารกิจชั่วคราว'), 'Pause menu shown');
  await clickBtn('เล่นต่อ');
  await page.waitForTimeout(200);
  assert(await page.evaluate(() => window.__DARK_WAR__.phaser.scene.isActive('GameScene')), 'Game resumed');

  assert(errors.length === 0, `Console errors: ${errors.join(' | ')}`);
  console.log('PHASE 2-8 PASS:', JSON.stringify({ state0, state1, ammoBefore, ammoAfter, ammoReloaded, errors }));
} finally {
  await browser.close();
  server.stop();
}
