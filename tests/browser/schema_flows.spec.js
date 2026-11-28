const { test, expect } = require('@playwright/test');

test('schema flow traces ordered tables, changed fields, and example values', async ({ page }) => {
  await page.goto('/data');
  await page.getByRole('button', { name: 'Explore schema and architecture' }).click();
  await expect(page.locator('#schema-flow option[value="compute-a-chunk-embedding"]')).toBeEnabled();
  await page.locator('#schema-flow').selectOption('compute-a-chunk-embedding');

  await expect(page.locator('.schema-node')).toHaveCount(3);
  await expect(page.locator('.schema-flow-path')).toHaveCount(2);
  await expect(page.locator('.schema-flow-numbers')).toHaveText(['1', '2', '3']);
  await expect(page.locator('#schema-flow-position')).toHaveText('1 / 3');
  await expect(page.locator('#schema-details')).toContainText('encrypted storage HTML');
  await expect(page.locator('#schema-details .schema-flow-narrative')).toContainText('What starts it');
  await expect(page.locator('#schema-details .schema-flow-expanded h4')).toHaveText(['What it is', 'What it does', 'What it does not do', 'How it plays out']);
  await expect(page.locator('#schema-details .schema-flow-deep-guide')).toContainText('Detailed guide');
  await expect(page.locator('#schema-details .schema-guide-figure')).toHaveCount(2);
  await expect(page.locator('[data-table="imported_pages"] .schema-node-example').first()).toContainText('→');
  await expect(page.locator('[data-table="document_chunks"] [data-field="embedding"]')).toHaveClass(/is-flow-write/);

  await page.locator('#schema-flow-next').click();
  await expect(page.locator('#schema-flow-position')).toHaveText('2 / 3');
  await expect(page.locator('#schema-details')).toContainText('document_versions');
  await expect(page.locator('#schema-details .schema-flow-state-ledger')).toContainText('imported_pages.page_id');
  await expect(page.locator('[data-table="imported_pages"] .schema-node-field.is-flow-state').first()).toContainText('now');
  await page.locator('#schema-flow-next').click();
  await expect(page.locator('#schema-details')).toContainText('local-hash-384-v1');

  await page.locator('[data-table="document_chunks"] [data-field="embedding"]').hover();
  await expect(page.locator('#schema-field-tooltip')).toContainText('384 dimensional semantic vector');

  const node = page.locator('[data-table="document_chunks"]');
  const header = node.locator('.schema-node-header');
  const before = await node.evaluate(element => element.style.left);
  const arrowBefore = await page.locator('.schema-flow-path').last().getAttribute('d');
  const box = await header.boundingBox();
  await page.mouse.move(box.x + 60, box.y + 15);
  await page.mouse.down();
  await page.mouse.move(box.x + 130, box.y + 55, { steps: 6 });
  await page.mouse.up();
  expect(await node.evaluate(element => element.style.left)).not.toBe(before);
  expect(await page.locator('.schema-flow-path').last().getAttribute('d')).not.toBe(arrowBefore);
  await page.locator('#schema-reset-layout').click();
  expect(await page.locator('[data-table="document_chunks"]').evaluate(element => element.style.left)).toBe(before);

  const [popout] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('#schema-popout').click(),
  ]);
  await expect(popout).toHaveURL(/\/data\?popout=1.*flow=compute-a-chunk-embedding/);
  await expect(popout.locator('body')).toHaveClass(/schema-popout/);
  await expect(popout.locator('.schema-node')).toHaveCount(3);
  await popout.close();

  const [inspector] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('#schema-flow-explain').click(),
  ]);
  await expect(page.locator('#schema-inspector-shell')).toBeHidden();
  await expect(inspector.locator('#schema-details h2')).toHaveText('document_chunks');
  await inspector.locator('#schema-panel-zoom-in').click();
  await expect(inspector.locator('#schema-panel-zoom-label')).toHaveText('110%');
  await expect(inspector.locator('#schema-details')).toHaveCSS('zoom', '1.1');
  await inspector.locator('#schema-panel-zoom-reset').click();
  await expect(inspector.locator('#schema-panel-zoom-label')).toHaveText('100%');
  await page.locator('#schema-flow-prev').click();
  await expect(inspector.locator('#schema-details h2')).toHaveText('document_versions');
  await inspector.close();
  await page.locator('#schema-show-inspector').click();
  await expect(page.locator('#schema-inspector-shell')).toBeVisible();

  await page.locator('#schema-overview-panel').evaluate(element => { element.open = true; });
  const [overview] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('[data-panel-popout="overview"]').click(),
  ]);
  await expect(page.locator('#schema-overview-panel')).toBeHidden();
  await expect(overview.locator('#schema-overview-panel')).toContainText('How data moves through the system');
  await overview.locator('#schema-panel-zoom-in').click();
  await expect(overview.locator('#schema-panel-zoom-label')).toHaveText('110%');
  await overview.close();

  await page.locator('#schema-relationships-panel').evaluate(element => { element.open = true; });
  const [relationships] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('[data-panel-popout="relationships"]').click(),
  ]);
  await relationships.locator('#schema-panel-zoom-out').click();
  await expect(relationships.locator('#schema-panel-zoom-label')).toHaveText('90%');
  await expect(relationships.locator('#schema-relationships-panel')).toHaveCSS('zoom', '0.9');
  await relationships.close();
});

test('flow MCQs hide feedback until a ten-question level is submitted', async ({ page }) => {
  await page.goto('/data');
  await page.getByRole('button', { name: 'Explore schema and architecture' }).click();
  await page.locator('#schema-flow').selectOption('compute-a-chunk-embedding');
  const [practice] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('#schema-flow-practice').click(),
  ]);
  await expect(practice).toHaveURL(/practice=1/);
  await expect(practice.locator('.schema-flow-quiz')).toHaveAttribute('open', '');
  await expect(practice.locator('.schema-quiz-question')).toHaveCount(30);
  await expect(practice.locator('.schema-quiz-progress')).toContainText('0 of 30 answered');
  await expect(practice.locator('.schema-quiz-feedback')).toHaveCount(0);
  await expect(practice.locator('.schema-quiz-option.is-correct')).toHaveCount(0);

  const positions = await practice.evaluate(() => {
    const flow = window.schemaFlowQuizzes['compute-a-chunk-embedding'];
    return ['basic', 'medium', 'hard'].map((level, levelIndex) => {
      const questions = [...document.querySelectorAll('.schema-quiz-level')][levelIndex].querySelectorAll('.schema-quiz-question');
      return flow[level].map((question, index) => [...questions[index].querySelectorAll('.schema-quiz-option')].findIndex(option => option.textContent === question.options[question.answer]));
    });
  });
  for (const level of positions) {
    const counts = [0, 1, 2, 3].map(position => level.filter(value => value === position).length).sort();
    expect(counts).toEqual([2, 2, 3, 3]);
  }

  for (const level of await practice.locator('.schema-quiz-level').all()) {
    for (const question of await level.locator('.schema-quiz-question').all()) await question.locator('.schema-quiz-option').first().click();
    await expect(level.locator('.schema-quiz-feedback')).toHaveCount(0);
    await level.locator('.schema-quiz-check').click();
    await expect(practice.locator('.schema-quiz-feedback')).toHaveCount((await practice.locator('.schema-quiz-level-score').count()) * 10);
  }
  await expect(practice.locator('.schema-quiz-results')).toBeVisible();
  await expect(practice.locator('.schema-quiz-results h4')).toContainText('/ 30');
  await expect(practice.locator('.schema-quiz-feedback.is-incorrect').first()).toContainText('Correct answer:');
  await practice.locator('.schema-quiz-restart').click();
  await expect(practice.locator('.schema-quiz-progress')).toContainText('0 of 30 answered');
  await expect(practice.locator('.schema-quiz-feedback')).toHaveCount(0);
  await practice.close();
});
