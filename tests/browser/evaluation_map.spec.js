const { test, expect } = require('@playwright/test');

test('evaluation map follows case keys across fixtures, runtime, and LangSmith', async ({ page }) => {
  await page.goto('/evaluation-guide?case_id=space-import-lookup');
  await expect(page.locator('.eval-map-node')).toHaveCount(12);
  await page.locator('[data-node="dbsource"] .eval-map-node-guide-button').click();
  await expect(page.locator('#eval-map-details')).toContainText('About this card');
  await expect(page.locator('#eval-map-details')).toContainText('What it does not do');
  await page.locator('.eval-map-table-links button', { hasText: 'document_chunks' }).click();
  await expect(page.locator('#eval-map-details')).toContainText('About document_chunks');
  await expect(page.locator('#eval-map-details')).toContainText('search_vector');
  await expect(page.locator('#eval-scenario-guide summary')).toContainText('space-import-lookup');
  await page.locator('#eval-scenario-guide summary').click();
  await expect(page.locator('#eval-scenario-guide')).toContainText('What it does not do');
  await expect(page.locator('#eval-step-guide summary')).toContainText('Build the example');
  await expect(page.locator('[data-node="labels"] [data-field="id"]')).toContainText('space-import-lookup');
  await page.locator('#eval-map-next').click();
  await expect(page.locator('#eval-step-guide summary')).toContainText('Load pages and permissions');
  await page.locator('#eval-step-guide summary').click();
  await expect(page.locator('#eval-step-guide')).toContainText('How it fulfills its purpose');
  await expect(page.locator('#eval-map-details')).toContainText('fixture_state and fixture_viewer');
  await page.locator('[data-node="corpus"] [data-field="states[fixture_state][fixture_viewer]"]').click();
  await expect(page.locator('#eval-map-details')).toContainText('site-a/101');
  await page.locator('#eval-map-search').fill('LangSmith');
  await expect(page.locator('[data-node="langsmith"]')).not.toHaveClass(/is-dimmed/);
  await expect(page.locator('[data-node="dbsource"]')).toHaveClass(/is-dimmed/);
  await page.locator('#eval-map-zoom-in').click();
  await expect(page.locator('#eval-map-zoom-label')).toHaveText('90%');
  await page.locator('#eval-map-search').fill('');
  const field = page.locator('[data-node="corpus"] [data-field="states[fixture_state][fixture_viewer]"]');
  await field.hover();
  await expect(page.locator('#eval-map-tooltip')).toContainText('The allowed cloud/page pairs');
  await field.click();
  const [inspector] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('#eval-map-inspector-popout').click(),
  ]);
  await expect(inspector.locator('body')).toHaveClass(/eval-map-panel-inspector/);
  await expect(inspector.locator('#eval-map-details')).toContainText('states[fixture_state][fixture_viewer]');
  await page.locator('#eval-map-next').click();
  await expect(inspector.locator('#eval-map-details')).toContainText('3 · Run retrieval and context');
  await inspector.close();

  const [nodeWindow] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('[data-node="corpus"] .eval-map-node-popout').click(),
  ]);
  await expect(nodeWindow.locator('body')).toHaveClass(/eval-map-panel-node/);
  await expect(nodeWindow.locator('.eval-map-node:visible')).toHaveCount(1);
  await nodeWindow.close();

  const [mapWindow] = await Promise.all([
    page.waitForEvent('popup'),
    page.locator('#eval-map-popout').click(),
  ]);
  await expect(mapWindow.locator('body')).toHaveClass(/eval-map-popout/);
  await expect(mapWindow.locator('.eval-map-node')).toHaveCount(12);
  await mapWindow.close();

  await page.locator('#eval-map-case').selectOption('no-confluence-access');
  await expect(page.locator('[data-node="labels"] [data-field="id"]')).toContainText('no-confluence-access');
  await expect(page.locator('#eval-scenario-guide summary')).toContainText('no-confluence-access');
  await expect(page.locator('[data-node="scores"] [data-field="page_recall_at_10"]')).toContainText('omitted');
});
