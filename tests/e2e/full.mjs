import { assert, attachErrorCollector, launchBrowser, startServer } from './browser.mjs';

const server = await startServer(4173);
const browser = await launchBrowser();
const results = [];

async function newPage(viewport = { width: 1280, height: 720 }, touch = false) {
  const page = await browser.newPage({
    viewport,
    hasTouch: touch,
    isMobile: touch,
  });
  const errors = attachErrorCollector(page);
  await page.goto(server.url, { waitUntil: 'networkidle' });
  await page.waitForSelector('#game-root canvas');
  await page.waitForTimeout(450);
  return { page, errors };
}

async function click(page, text) {
  await page.locator('button', { hasText: text }).first().click();
  await page.waitForTimeout(120);
}

async function debug(page) {
  return page.evaluate(() => window.__DARK_WAR__.getScene()?.getDebugState());
}

async function deployStage(page, stageNumber, weapon = 'standard', difficulty = 'normal') {
  // Unlock all stages through the save system (simulating prior campaign completion for isolated stage tests)
  await page.evaluate(([n, w, d]) => {
    const app = window.__DARK_WAR__;
    app.save.save({ unlockedStage: n, selectedWeapon: w, selectedDifficulty: d });
    app.ui.go('mainMenu');
  }, [stageNumber, weapon, difficulty]);
  await page.waitForTimeout(150);
  await click(page, 'เริ่มแคมเปญใหม่');
  await click(page, 'เลือกด่าน');
  await page.locator('.grid > .panel').nth(stageNumber - 1).locator('button').click();
  await page.waitForTimeout(120);
  await click(page, 'ไปเลือกอาวุธ');
  await click(page, 'ยืนยันและออกปฏิบัติการ');
  await page.waitForTimeout(550);
}

try {
  // ============ A. REAL COMBAT & AI ============
  {
    const { page, errors } = await newPage();
    await deployStage(page, 5, 'rapid', 'normal'); // stage 5 has many enemy varieties
    let st = await debug(page);
    assert(st.stage === 5 && st.weapon === 'rapid', `Deployed stage 5 rapid: ${JSON.stringify(st)}`);

    // Move right into detection range of first enemy (x=500)
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(1400);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(600);
    st = await debug(page);
    assert(st.playerX > 330, `Player moved toward enemies: x=${st.playerX}`);
    // Place player in open ground within deterministic detection range of the first patrol
    await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      const e = s.enemies[0];
      s.player.sprite.setPosition(Math.max(460, e.x - 60), s.stageSystem.stage.groundY - 2);
      s.player.hp = 100;
    });
    await page.waitForTimeout(600);
    const ai = await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      return s.enemies.filter((e) => !e.isDead).map((e) => ({ kind: e.kind, state: e.state, hp: e.hp }));
    });
    if (!ai.some((e) => e.state !== 'patrol')) {
      console.log('AI DIAG:', await page.evaluate(() => {
        const s = window.__DARK_WAR__.getScene();
        const e = s.enemies[0];
        return {
          playerX: s.player.x, playerY: s.player.y, playerDead: s.player.isDead,
          pendingRespawn: s.pendingRespawn, stageFinished: s.stageFinished,
          enemyX: e.x, enemyY: e.y, centerY: e.centerY, state: e.state,
          diff: s.difficulty, dist: s.aiContext().difficulty.detectionRange * e.def.detectionRange,
        };
      }));
    }
    assert(ai.some((e) => e.state !== 'patrol'), `AI reacted to player: ${JSON.stringify(ai.slice(0, 4))}`);

    // Aim at nearest active enemy and fire until kill
    const target = await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      const e = s.enemies.filter((x) => !x.isDead)
        .sort((a, b) => Math.abs(a.x - s.player.x) - Math.abs(b.x - s.player.x))[0];
      return { x: e.x, y: e.centerY, hp: e.hp, kind: e.kind };
    });
    const aim = async (wx, wy) => {
      const p = await page.evaluate(([x, y]) => {
        const s = window.__DARK_WAR__.getScene();
        const r = s.game.canvas.getBoundingClientRect();
        return {
          cx: r.left + (x - s.cameras.main.scrollX) * (r.width / 960),
          cy: r.top + (y - s.cameras.main.scrollY) * (r.height / 540),
        };
      }, [wx, wy]);
      await page.mouse.move(p.cx, p.cy);
    };
    const totalHpBefore = await page.evaluate(() =>
      window.__DARK_WAR__.getScene().enemies.reduce((n, e) => n + e.hp, 0));
    await aim(target.x, target.y);
    await page.mouse.down();
    await page.waitForTimeout(1600);
    await page.mouse.up();
    st = await debug(page);
    const totalHpAfter = await page.evaluate(() =>
      window.__DARK_WAR__.getScene().enemies.reduce((n, e) => n + e.hp, 0));
    assert(totalHpAfter < totalHpBefore - 10 || st.enemiesDefeated > 0,
      `Combat dealt real damage/kills: hp ${totalHpBefore} -> ${totalHpAfter}, score=${st.score}, kills=${st.enemiesDefeated}`);
    assert(errors.length === 0, `Combat console errors: ${errors.join(' | ')}`);
    results.push('A. Combat + AI detection/attack PASS');
    await page.close();
  }

  // ============ B. LIVES, RESPAWN, GAME OVER, RETRY ============
  {
    const { page, errors } = await newPage();
    await deployStage(page, 1, 'standard', 'normal');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyD');
    const movedX = (await debug(page)).playerX;
    assert(movedX > 200, `Moved before death: ${movedX}`);

    await page.evaluate(() => window.__DARK_WAR__.getScene().qaDamagePlayer(200));
    await page.waitForTimeout(1600);
    let st = await debug(page);
    assert(st.lives === 2, `Lost 1 life: ${st.lives}`);
    assert(st.playerHp === 100, `HP reset on respawn: ${st.playerHp}`);
    assert(Math.abs(st.playerX - 90) < 5, `Respawned at stage start (no checkpoints): ${st.playerX}`);

    await page.evaluate(() => window.__DARK_WAR__.getScene().qaDamagePlayer(200));
    await page.waitForTimeout(1600);
    await page.evaluate(() => window.__DARK_WAR__.getScene().qaDamagePlayer(200));
    await page.waitForTimeout(1800);
    assert((await page.textContent('.panel-title')).includes('ภารกิจล้มเหลว'), 'Game Over screen shown after 3 deaths');
    assert((await page.textContent('.panel')).includes('3 / 3'), 'Game Over shows lives used');
    await click(page, 'ลองด่านใหม่อีกครั้ง');
    await page.waitForTimeout(550);
    st = await debug(page);
    if (!st) console.log('RETRY DIAG ERRORS:', errors, await page.evaluate(() => ({
      screen: window.__DARK_WAR__.ui ? document.querySelector('.screen.active')?.textContent?.slice(0, 100) : null,
      scenes: window.__DARK_WAR__.phaser.scene.getScenes(false).map((s) => ({ key: s.scene.key, active: s.sys.settings.active, status: s.sys.settings.status })),
    })));
    assert(st && st.lives === 3 && st.playerHp === 100 && st.score === 0 && st.enemiesAlive === 10, `Retry fully reset stage: ${JSON.stringify(st)}`);
    assert(errors.length === 0, `Life system console errors: ${errors.join(' | ')}`);
    results.push('B. 3 Lives / Respawn / Game Over / Retry PASS');
    await page.close();
  }

  // ============ C. ALL 5 STAGES, BOSSES, UNLOCK, REPLAY, SAVE ============
  {
    const { page, errors } = await newPage();
    for (let n = 1; n <= 5; n++) {
      // Navigate to stage via Campaign screen (tests sequential unlock)
      await page.evaluate(() => window.__DARK_WAR__.ui.go('mainMenu'));
      await page.waitForTimeout(120);
      await click(page, 'เลือกด่าน');
      const cards = page.locator('.grid > .panel');
      const nth = cards.nth(n - 1);
      const disabled = await nth.locator('button').count();
      assert(disabled === 1, `Stage ${n} unlocked before deploy (before=${n - 1})`);
      await nth.locator('button').click();
      await page.waitForTimeout(120);
      await click(page, 'ไปเลือกอาวุธ');
      await click(page, 'ยืนยันและออกปฏิบัติการ');
      await page.waitForTimeout(600);

      let st = await debug(page);
      if (!st) console.log(`STAGE ${n} DIAG ERRORS:`, errors, await page.evaluate(() => ({
        activeScreen: document.querySelector('.screen.active')?.textContent?.slice(0, 120),
        scenes: window.__DARK_WAR__.phaser.scene.getScenes(false).map((s) => ({ key: s.scene.key, active: s.sys.settings.active })),
      })));
      assert(st && st.stage === n, `Stage ${n} loaded`);

      // Activate boss by moving near its trigger and verify Boss HUD/AI
      if (n === 2 || n === 4 || n === 5) {
        await page.evaluate(() => {
          const s = window.__DARK_WAR__.getScene();
          const boss = s.enemies.find((e) => e.isBoss);
          s.player.sprite.setPosition(boss.x - 220, s.stageSystem.stage.groundY - 2);
        });
        await page.waitForTimeout(900);
        st = await debug(page);
        assert(st.bossActive && st.bossHp > 0, `Stage ${n} boss activated: hp=${st.bossHp}`);
        assert(await page.locator('#hud-boss-bar.active').count() === 1, `Stage ${n} boss HP bar visible`);
        // Verify boss uses special attacks & phases when damaged
        await page.evaluate(() => {
          const s = window.__DARK_WAR__.getScene();
          const boss = s.enemies.find((e) => e.isBoss);
          s.handleEnemyHit(boss, boss.maxHp * 0.7, boss.x, boss.centerY, false);
        });
        await page.waitForTimeout(350);
        const phase = await page.evaluate(() => window.__DARK_WAR__.getScene().enemies.find((e) => e.isBoss).phase);
        assert(phase >= 2, `Stage ${n} boss phase transition: ${phase}`);
      }

      // Complete objectives and reach exit
      await page.evaluate(() => {
        const s = window.__DARK_WAR__.getScene();
        s.qaCompleteObjectives();
        s.qaMovePlayerToExit();
      });
      await page.waitForTimeout(850);
      const title = await page.textContent('.panel-title');
      assert(title.includes('ผ่านด่านสำเร็จ') || title.includes('ผ่านแคมเปญสำเร็จ'), `Stage ${n} result screen: ${title}`);
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dark_war_pixel_assault_save')));
      assert(saved.stages[String(n)]?.completed === true, `Stage ${n} saved as completed`);
      if (n < 5) assert(saved.unlockedStage >= n + 1, `Stage ${n + 1} unlocked`);
      results.push(`C${n}. Stage ${n} playable, objectives, boss/HUD, result, unlock PASS`);
    }

    // Replay old stage must not lock later stages
    await click(page, 'กลับเมนูหลัก');
    await click(page, 'เลือกด่าน');
    await page.locator('.grid > .panel').nth(0).locator('button').click();
    await click(page, 'ไปเลือกอาวุธ');
    await click(page, 'ยืนยันและออกปฏิบัติการ');
    await page.waitForTimeout(550);
    await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      s.qaCompleteObjectives();
      s.qaMovePlayerToExit();
    });
    await page.waitForTimeout(800);
    const afterReplay = await page.evaluate(() => JSON.parse(localStorage.getItem('dark_war_pixel_assault_save')));
    assert(afterReplay.unlockedStage === 5, `Replay didn't lock later stages: unlocked=${afterReplay.unlockedStage}`);

    // Persistence across full page reload
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    const reloaded = await page.evaluate(() => window.__DARK_WAR__.save.get());
    assert(reloaded.unlockedStage === 5 && reloaded.stages['3'].completed, 'Save persisted after browser refresh');
    assert(errors.length === 0, `Campaign console errors: ${errors.join(' | ')}`);
    results.push('C6. Stage Replay + Save persistence PASS');
    await page.close();
  }

  // ============ D. DIFFICULTY & SETTINGS ============
  {
    const { page, errors } = await newPage();
    await click(page, 'ตั้งค่า');
    // Master volume slider
    await page.locator('input[type="range"]').first().fill('0.3');
    await page.waitForTimeout(100);
    assert(await page.evaluate(() => Math.abs(window.__DARK_WAR__.save.get().settings.masterVolume - 0.3) < 0.01), 'Volume persisted');
    // Key binding: change Jump to KeyJ
    await page.locator('.screen.active .grid > .row', { hasText: 'กระโดด' }).locator('button').click();
    await page.keyboard.press('KeyJ');
    await page.waitForTimeout(120);
    assert(await page.evaluate(() => window.__DARK_WAR__.input.getBindings().jump === 'KeyJ'), 'Key rebinding applied to live input');
    // Touch toggle
    await click(page, 'ปุ่มสัมผัส: ปิด');
    assert(await page.evaluate(() => window.__DARK_WAR__.save.get().settings.touchEnabled === true), 'Touch setting saved');
    // Reset settings
    await click(page, 'รีเซ็ตตั้งค่า');
    assert(await page.evaluate(() => window.__DARK_WAR__.input.getBindings().jump === 'Space'), 'Reset settings restored key bindings');

    // Difficulty really changes enemy HP
    await click(page, 'กลับ');
    await click(page, 'เริ่มแคมเปญใหม่');
    await page.locator('.grid > .panel', { hasText: 'ไฟดับ' }).locator('button').click();
    await click(page, 'เลือกด่าน');
    await click(page, 'ออกปฏิบัติการ');
    await click(page, 'ไปเลือกอาวุธ');
    await click(page, 'ยืนยันและออกปฏิบัติการ');
    await page.waitForTimeout(500);
    const hardHp = await page.evaluate(() => window.__DARK_WAR__.getScene().enemies[0].maxHp);
    assert(hardHp > 34, `Hard increased enemy HP: ${hardHp}`);
    assert(errors.length === 0, `Settings console errors: ${errors.join(' | ')}`);
    results.push('D. Settings / Key Binding / Difficulty real effect PASS');
    await page.close();
  }

  // ============ E. MOBILE TOUCH CONTROLS ============
  {
    const { page, errors } = await newPage({ width: 844, height: 390 }, true);
    await page.evaluate(() => window.__DARK_WAR__.save.updateSettings({ touchEnabled: true }));
    await page.evaluate(() => window.__DARK_WAR__.ui.go('mainMenu'));
    await page.waitForTimeout(150);
    await click(page, 'เริ่มแคมเปญใหม่');
    await click(page, 'เลือกด่าน');
    await click(page, 'ออกปฏิบัติการ');
    await click(page, 'ไปเลือกอาวุธ');
    await click(page, 'ยืนยันและออกปฏิบัติการ');
    await page.waitForTimeout(600);
    assert(await page.locator('#touch-controls.active').count() === 1, 'Touch controls appear automatically on touch device');
    const layout = await page.evaluate(() => {
      const ids = ['tc-stick', 'tc-fire', 'tc-jump', 'tc-dodge', 'tc-special', 'tc-reload'];
      return ids.map((id) => {
        const r = document.getElementById(id).getBoundingClientRect();
        return { id, x: r.x, y: r.y, w: r.width, h: r.height };
      });
    });
    for (let i = 0; i < layout.length; i++) {
      for (let j = i + 1; j < layout.length; j++) {
        const a = layout[i], b = layout[j];
        const overlap = a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
        assert(!overlap, `Touch controls not overlapping: ${a.id} vs ${b.id}`);
      }
    }
    // Virtual joystick moves player
    const x0 = (await debug(page)).playerX;
    const stick = layout.find((l) => l.id === 'tc-stick');
    await page.mouse.move(stick.x + stick.w / 2, stick.y + stick.h / 2);
    await page.mouse.down();
    await page.mouse.move(stick.x + stick.w / 2 + 45, stick.y + stick.h / 2);
    await page.waitForTimeout(500);
    await page.mouse.up();
    const x1 = (await debug(page)).playerX;
    assert(x1 > x0 + 20, `Joystick moved player: ${x0} -> ${x1}`);
    // Touch fire button consumes ammo
    const fire = layout.find((l) => l.id === 'tc-fire');
    const ammo0 = (await debug(page)).ammo;
    await page.mouse.move(fire.x + fire.w / 2, fire.y + fire.h / 2);
    await page.mouse.down();
    await page.waitForTimeout(350);
    await page.mouse.up();
    const ammo1 = (await debug(page)).ammo;
    assert(ammo1 < ammo0, `Touch fire button fired: ${ammo0} -> ${ammo1}`);
    assert(errors.length === 0, `Mobile console errors: ${errors.join(' | ')}`);
    results.push('E. Mobile landscape / touch layout / joystick / fire PASS');
    await page.close();
  }

  // ============ F. PERFORMANCE ============
  {
    const { page, errors } = await newPage();
    await deployStage(page, 5, 'rapid', 'hard');
    const fps = await page.evaluate(() => new Promise((resolve) => {
      let frames = 0;
      const start = performance.now();
      const tick = () => {
        frames++;
        if (performance.now() - start > 2000) resolve(Math.round(frames / ((performance.now() - start) / 1000)));
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));
    assert(fps >= 45, `Performance target >=45 FPS in headless Chrome, got ${fps}`);
    assert(errors.length === 0, `Performance console errors: ${errors.join(' | ')}`);
    results.push(`F. Performance ${fps} FPS PASS`);
    await page.close();
  }

  // ============ G. REGRESSION: WORLD BOUNDS, PAUSE->SETTINGS, RESPAWN CLEANUP ============
  {
    const { page, errors } = await newPage();
    await deployStage(page, 1, 'standard', 'normal');
    const bounds = await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      return { worldWidth: s.physics.world.bounds.width, stageWidth: s.stageSystem.stage.width, exitX: s.stageSystem.stage.exitX };
    });
    assert(bounds.worldWidth === bounds.stageWidth, `Physics world spans full stage: ${JSON.stringify(bounds)}`);

    // Real movement past the old 960px canvas-bound wall
    await page.evaluate(() => { window.__DARK_WAR__.getScene().player.takeDamage = () => false; });
    await page.keyboard.down('KeyD');
    for (let i = 0; i < 34; i++) {
      if (i % 2 === 0) await page.keyboard.press('Space');
      await page.waitForTimeout(200);
    }
    await page.keyboard.up('KeyD');
    const walkedX = (await debug(page)).playerX;
    assert(walkedX > 1150, `Player walks beyond canvas width into stage: x=${walkedX}`);

    // Walk through the exit gate after completing objectives (no teleport past the gate)
    await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      s.qaCompleteObjectives();
      s.player.sprite.setPosition(s.stageSystem.stage.exitX - 80, s.stageSystem.stage.groundY - 2);
    });
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(750);
    await page.keyboard.up('KeyD');
    await page.waitForTimeout(650);
    assert((await page.textContent('.panel-title')).includes('ผ่านด่านสำเร็จ'), 'Walking into exit gate finishes stage');

    // Pause -> Settings -> Back -> Pause -> Resume keeps the GameScene alive
    await deployStage(page, 1, 'standard', 'normal');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(180);
    await click(page, 'ตั้งค่า');
    await click(page, 'กลับ');
    assert((await page.textContent('.panel-title')).includes('หยุดภารกิจชั่วคราว'), 'Settings returns to Pause menu');
    await click(page, 'เล่นต่อ');
    await page.waitForTimeout(250);
    const resumed = await page.evaluate(() => {
      const app = window.__DARK_WAR__;
      return { scene: !!app.getScene(), active: app.phaser.scene.isActive('GameScene') };
    });
    assert(resumed.scene && resumed.active, `GameScene survives Pause -> Settings -> Resume: ${JSON.stringify(resumed)}`);

    // Respawn destroys prior stage objects and resets the particle pool
    const childrenBefore = await page.evaluate(() => window.__DARK_WAR__.getScene().children.list.length);
    await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      s.player.takeDamage = Object.getPrototypeOf(s.player).takeDamage;
      s.qaDamagePlayer(200);
    });
    await page.waitForTimeout(1700);
    const cleanup = await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      const children = s.children.list.length;
      s.effects.explosion(200, 300, 40);
      return {
        lives: s.lifeSystem.lives,
        children,
        staleChildren: s.children.list.filter((o) => !o.scene).length,
        staleParticles: s.effects.pool.filter((p) => !p.obj.scene).length,
        reusedParticles: s.effects.pool.filter((p) => p.obj.scene).length,
      };
    });
    assert(cleanup.lives === 2 && cleanup.children <= childrenBefore + 5 && cleanup.staleChildren === 0
      && cleanup.staleParticles === 0 && cleanup.reusedParticles > 0,
    `Respawn cleanup has no stale objects: before=${childrenBefore}, ${JSON.stringify(cleanup)}`);

    // Moving platforms carry the standing player instead of sliding out from under them
    await deployStage(page, 3, 'standard', 'normal');
    const platformSample = () => page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      const m = s.stageSystem.moving[0];
      return {
        playerX: s.player.x,
        platX: m.sprite.x,
        onFloor: s.player.body.blocked.down || s.player.body.touching.down,
      };
    });
    await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      const m = s.stageSystem.moving[0];
      s.player.sprite.setPosition(m.sprite.x, m.sprite.y - 10);
      s.player.takeDamage = () => false;
    });
    await page.waitForTimeout(300);
    const p1 = await platformSample();
    await page.waitForTimeout(900);
    const p2 = await platformSample();
    assert(Math.abs((p2.playerX - p1.playerX) - (p2.platX - p1.platX)) < 2 && p2.onFloor,
      `Moving platform carries player: ${JSON.stringify({ p1, p2 })}`);

    assert(errors.length === 0, `Regression console errors: ${errors.join(' | ')}`);
    results.push('G. World bounds / exit walk / Pause-Settings / Respawn / Moving platform PASS');
    await page.close();
  }

  // ============ H. PROJECTILE POOL REUSE REGRESSION ============
  {
    const { page, errors } = await newPage();
    await deployStage(page, 1, 'rapid', 'normal');
    await page.evaluate(() => { window.__DARK_WAR__.getScene().player.takeDamage = () => false; });
    await page.mouse.move(900, 100); // clear upward-right path; projectile lifetime expires during sustained fire
    const ammoBefore = (await debug(page)).ammo;
    await page.mouse.down();
    await page.waitForTimeout(3000);
    const poolState = await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      const shots = s.combat.playerShots.getChildren();
      const active = shots.filter((o) => o.active);
      return {
        ammo: s.weaponSystem.ammo,
        pool: shots.length,
        active: active.length,
        disabledActive: active.filter((o) => !o.body.enable).length,
        stoppedActive: active.filter((o) => Math.hypot(o.body.velocity.x, o.body.velocity.y) < 100).length,
        movingActive: active.filter((o) => o.body.enable && Math.hypot(o.body.velocity.x, o.body.velocity.y) >= 100).length,
      };
    });
    await page.mouse.up();
    assert(ammoBefore - poolState.ammo > 20, `Rapid fire maintained through projectile reuse: ${JSON.stringify(poolState)}`);
    assert(poolState.pool < 30 && poolState.disabledActive === 0 && poolState.stoppedActive === 0 && poolState.movingActive > 0,
      `Reused projectile bodies stay enabled and moving: ${JSON.stringify(poolState)}`);

    // Environment: a real projectile aimed at stage-1 cover must be consumed by collision.
    await deployStage(page, 1, 'standard', 'normal');
    await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      s.player.takeDamage = () => false;
      for (const e of s.enemies) e.sprite.body.enable = false;
      s.player.sprite.setPosition(1000, 458);
      s.player.body.setVelocity(0, 0);
    });
    await page.waitForTimeout(180); // let the followed camera settle before converting world -> screen
    const aimPoint = await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      const m = s.player.muzzlePosition;
      const rect = s.game.canvas.getBoundingClientRect();
      return {
        clientX: rect.left + (1300 - s.cameras.main.scrollX) * rect.width / 960,
        clientY: rect.top + (m.y - s.cameras.main.scrollY) * rect.height / 540,
      };
    });
    await page.mouse.move(aimPoint.clientX, aimPoint.clientY);
    await page.mouse.down();
    await page.waitForTimeout(90);
    await page.mouse.up();
    await page.waitForTimeout(180);
    const environmentState = await page.evaluate(() => {
      const s = window.__DARK_WAR__.getScene();
      return {
        hit: s.combat.playerShots.getChildren().some((o) => !o.active && !o.body.enable && o.x >= 1070 && o.x < 1180),
        aim: s.player.aimAngle,
        scroll: s.cameras.main.scrollX,
        ammo: s.weaponSystem.ammo,
        shots: s.combat.playerShots.getChildren().map((o) => ({ active: o.active, enabled: o.body.enable, x: o.x, y: o.y, vx: o.body.velocity.x })),
      };
    });
    assert(environmentState.hit, `Projectile collides with cover and is removed from active physics: ${JSON.stringify(environmentState)}`);
    assert(errors.length === 0, `Projectile pool/collision console errors: ${errors.join(' | ')}`);
    results.push('H. Sustained rapid fire / pool reuse / enabled bodies / cover collision PASS');
    await page.close();
  }

  console.log('\n=== FULL E2E SUITE RESULTS ===');
  for (const r of results) console.log('  ✓', r);
} finally {
  await browser.close();
  server.stop();
}
