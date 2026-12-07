import assert from 'node:assert/strict';

// Wait for the camera to settle before clicking a small target in the wide view.
async function clickWorld(page, target, timeout) {
  const position = await page.evaluate(async ({ target, timeout }) => {
    const game = window.tervainQA;
    function screen(lift) {
      if (target.site !== undefined) return game.project(target.site, lift);
      const [x, z] = target.ground ?? [game.state.guardX, game.state.guardZ];
      return game.projectWorld(x, z, lift);
    }
    function pick() {
      for (const lift of target.ground ? [0] : [.95, 1.45, .5, 1.75]) {
        const [cx, cy] = screen(lift);
        for (const [dx, dy] of [[0,0],[0,5],[0,-7],[7,0],[-7,0],[12,8],[-12,-8]]) {
          const x = cx + dx, y = cy + dy;
          if (document.elementFromPoint(x, y)?.id !== 'world') continue;
          const hit = game.pick(x, y);
          if (target.ground) {
            if (hit?.kind === 'ground' && Math.hypot(hit.x - target.ground[0], hit.z - target.ground[1]) < .85) return [x, y];
          } else if (target.guard ? hit?.guard : hit?.site === target.site) return [x, y];
        }
      }
      return null;
    }
    let last = screen(1), still = 0;
    const end = performance.now() + timeout;
    while (performance.now() < end) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const next = screen(1);
      still = Math.hypot(last[0] - next[0], last[1] - next[1]) < .08 ? still + 1 : 0;
      last = next;
      if (still >= 3) {
        const hit = pick();
        if (hit) return hit;
      }
    }
    throw Error('No visible world target at ' + JSON.stringify(target));
  }, { target, timeout });
  await page.mouse.click(...position);
}

export async function checkRally(browser, base, monitor, timeout) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  try {
    const page = await context.newPage();
    monitor(page);
    const action = name => page.locator(`[data-threat-action="${name}"]:visible`);
    await page.addInitScript(() => {
      const key = 'tervain:0.3:reed-crossing:1';
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
        Version: 9, X: 1.5, Z: 0, Hp: 12, Built: true, CombatSeed: 1574,
        Residents: { RandomState: 13 }, Town: { Briefed: true },
        ResidentClock: { Hours: 7.55, LastLongRest: -100, Locations: [] },
      }));
    });
    const resume = async () => {
      await page.getByRole('button', { name: 'Continue', exact: true }).click({ timeout });
      await page.waitForFunction(() => tervainQA.playing && tervainQA.draws > 0, null, { timeout });
    };
    await page.goto(base.href);
    await resume();
    await page.mouse.move(650, 350);
    await page.mouse.wheel(0, 1400);
    await page.waitForFunction(() => tervainQA.zoom >= 2, null, { timeout });
    await clickWorld(page, { guard: true }, timeout);
    await action('insight').click({ timeout });
    await page.waitForFunction(() => tervainQA.enemySupport?.insight?.success, null, { timeout });
    assert.equal(await page.evaluate(() => tervainQA.encounter), null);
    await page.locator('#rally-helper').selectOption('torren');
    await action('approach').click({ timeout });
    await page.waitForFunction(() => tervainQA.state.planned > 0, null, { timeout });
    assert.equal(await page.evaluate(() => tervainQA.enemySupport.helpers.find(helper => helper.id === 'torren').roll), null);
    await page.waitForFunction(() => tervainQA.state.planned === 0, null, { timeout });
    assert.equal(await page.evaluate(() => tervainQA.encounter), null);
    await action('rally').click({ timeout });
    await page.waitForFunction(() => tervainQA.living.supporter?.id === 'torren', null, { timeout });
    await clickWorld(page, { ground: [7.1, -.18] }, timeout);
    await page.waitForFunction(() => tervainQA.encounter?.phase === 'active', null, { timeout });
    if (!await action('signal').isVisible()) await page.locator('.combat-inspect-enemy').click();
    const position = page.locator('#enemy-assessment .assessment-reason').first();
    await position.waitFor({ timeout });
    assert.match(await position.textContent(), /\d+ hex(?:es)? away · (?:Clear line of sight|Line of sight blocked)/);
    await page.locator('#enemy-assessment').getByText(/hex(?:es)? from your volunteer to Aldric.*Keeps your action/).waitFor({ timeout });
    const checks = page.locator('#enemy-assessment details');
    assert.equal(await checks.evaluate(details => details.open), false);
    await checks.locator('summary').click();
    await checks.getByText(/Persuasion.*Success/).waitFor({ timeout });
    await checks.locator('summary').click();
    const panel = await page.locator('#enemy-assessment').boundingBox();
    const initiative = await page.locator('#combat-initiative').boundingBox();
    assert.ok(panel.x >= 0 && panel.x + panel.width < initiative.x, 'Wide combat view keeps the assessment to one side');
    await page.setViewportSize({ width: 390, height: 700 });
    const compactPanel = await page.locator('#enemy-assessment').boundingBox();
    const compactDock = await page.locator('.combat-dock').boundingBox();
    assert.ok(compactPanel.x >= 0 && compactPanel.x + compactPanel.width <= 390 &&
      compactPanel.y + compactPanel.height < compactDock.y, 'Narrow combat view keeps assessment and controls apart');
    await page.setViewportSize({ width: 1280, height: 800 });
    await action('signal').click({ timeout });
    await page.waitForFunction(() => tervainQA.combatEffects.last?.kind === 'ally-sling', null, { timeout });
    const shot = await page.evaluate(() => tervainQA.encounter.effects.find(e => e.kind === 'ally-sling'));
    assert.equal(shot.actor, 'torren');
    assert.ok(shot.originX > 0, 'The ferryman crossed the bridge with the traveler');
    await page.reload();
    await resume();
    await page.waitForFunction(() => !!tervainQA.encounter, null, { timeout });
    assert.equal(await page.evaluate(() => tervainQA.encounter.effects.filter(e => e.kind === 'ally-sling').length), 1);
    assert.equal(await page.evaluate(() => tervainQA.combatEffects.started), 0, 'Reload must not replay the covering shot');
  } finally {
    await context.close();
  }
}
