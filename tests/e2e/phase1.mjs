import { assert, attachErrorCollector, launchBrowser, startServer } from './browser.mjs';

const server = await startServer(4173);
const browser = await launchBrowser();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = attachErrorCollector(page);
  await page.goto(server.url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#game-root canvas', { timeout: 10000 });
  await page.waitForTimeout(600);

  const canvasInfo = await page.evaluate(() => {
    const c = document.querySelector('#game-root canvas');
    return { w: c.width, h: c.height, rect: c.getBoundingClientRect().toJSON() };
  });
  assert(canvasInfo.w === 960 && canvasInfo.h === 540, 'Phaser canvas logical size is 960x540');
  assert(canvasInfo.rect.width > 400 && canvasInfo.rect.height > 200, 'Canvas is visible and scaled');
  assert((await page.textContent('#ui-root')).includes('DARK WAR'), 'Boot UI renders');
  const activeScene = await page.evaluate(() => window.__DARK_WAR__?.phaser?.scene?.getScenes(true).map((s) => s.scene.key));
  assert(activeScene.includes('MenuBackdropScene'), `Backdrop scene active, got ${activeScene}`);
  assert(errors.length === 0, `No console errors: ${errors.join(' | ')}`);
  console.log('PHASE 1 PASS:', JSON.stringify({ canvasInfo, activeScene, errors }));
} finally {
  await browser.close();
  server.stop();
}
