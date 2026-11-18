const { test, expect } = require('@playwright/test');

async function connectConfluence(page, site = 'site-b') {
  await page.goto('/');
  await page.getByRole('link', { name: 'Connect Confluence' }).click();
  await expect(page.getByRole('heading', { name: 'Select a site' })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Site', exact: true }).locator('option')).toHaveCount(2);
  await page.getByRole('combobox', { name: 'Site', exact: true }).selectOption(site);
  await page.getByRole('button', { name: 'Use site' }).click();
  await expect(page).toHaveURL(/\/connections$/);
  await expect(page.locator('#connection-list')).toContainText(`confluence · Site ${site.slice(-1).toUpperCase()} · active`);
  await expect(page.getByRole('combobox', { name: 'Confluence site' })).toContainText(`Site ${site.slice(-1).toUpperCase()}`);
}

test('connect, import, exchange chat turns, restore history, and revoke access', async ({ page }) => {
  await page.goto('/chat');
  await page.getByRole('textbox', { name: 'Question' }).fill('What is in the fixture?');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('#chat-turns')).toContainText('Confluence access is unavailable');

  await connectConfluence(page);
  await page.getByRole('button', { name: 'Start full import' }).click();
  await expect(page.locator('#import-message')).toHaveText('Select at least one space.');
  await page.getByRole('checkbox', { name: 'Engineering (ENG)' }).check();
  await page.getByRole('button', { name: 'Start full import' }).click();
  await expect(page.locator('#import-message')).toHaveText('Full import queued.');
  const runs = await (await page.request.get('/api/imports')).json();
  const run = runs[0];
  expect(run.status).toBe('pending');
  const processed = await page.request.post(`/fixture/process-imports?run_id=${run.id}`);
  expect(processed.ok()).toBeTruthy();
  expect((await processed.json()).processed).toBe(true);
  await expect(page.locator('#import-runs')).toContainText('completed · 1 pages imported');

  await page.getByRole('link', { name: 'Chat', exact: true }).click();
  await page.getByRole('textbox', { name: 'Question' }).fill('What is in the Browser fixture page?');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('#chat-turns .chat-turn').last()).toContainText('Authorized evidence was supplied [S1]');
  await expect(page.locator('#chat-turns .chat-turn').last().locator('.chat-sources a')).toContainText('Browser fixture page');
  await page.getByRole('textbox', { name: 'Question' }).fill('Where did that answer come from?');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('#chat-turns .chat-turn')).toHaveCount(2);
  await expect(page.locator('#conversation-list').getByRole('button', { name: 'What is in the Browser fixture page?' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'What is in the Browser fixture page?' }).click();
  await expect(page.locator('#chat-turns .chat-turn')).toHaveCount(2);
  await page.getByRole('button', { name: 'New conversation' }).click();
  await expect(page.locator('#chat-turns .chat-turn')).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Question' }).fill('Tell me about the Browser fixture.');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('#chat-turns .chat-turn')).toHaveCount(1);
  await expect(page.locator('#conversation-list').getByRole('button')).toHaveCount(3);

  await page.getByRole('link', { name: 'Connections', exact: true }).click();
  await page.getByRole('button', { name: 'Disconnect confluence from Site B' }).click();
  await expect(page.locator('#connection-list')).toContainText('No connections yet.');
  await expect(page.getByRole('combobox', { name: 'Confluence site' })).toBeDisabled();
  await expect(page.getByRole('combobox', { name: 'Confluence site' }).locator('option')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start full import' })).toBeDisabled();
  await page.getByRole('link', { name: 'Chat', exact: true }).click();
  await page.getByRole('button', { name: 'What is in the Browser fixture page?' }).click();
  await expect(page.locator('#chat-turns')).toContainText("source is no longer accessible");
  await expect(page.locator('#chat-turns .chat-sources a')).toHaveCount(0);
  await page.getByRole('textbox', { name: 'Question' }).fill('Can you still read that page?');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('#chat-turns .chat-turn').last()).toContainText('Confluence access is unavailable');
});

test('an invalid site selection handle stays unconnected', async ({ page }) => {
  await page.goto('/connections?selection=not-a-valid-selection');
  await expect(page.locator('#connection-status')).toContainText('Site selection expired');
  await expect(page.getByRole('heading', { name: 'Select a site' })).toBeHidden();
  await expect(page.locator('#connection-list')).toContainText('No connections yet.');
});

test('a connected viewer gets no answer before import, and a cancelled import can retry', async ({ page }) => {
  await connectConfluence(page, 'site-a');
  await page.getByRole('link', { name: 'Chat', exact: true }).click();
  await page.getByRole('textbox', { name: 'Question' }).fill('What is on the fixture page?');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('#chat-turns')).toContainText('I could not find accessible evidence');
  await expect(page.locator('#chat-turns .chat-sources a')).toHaveCount(0);

  await page.getByRole('link', { name: 'Connections', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Engineering (ENG)' }).check();
  await page.getByRole('button', { name: 'Start full import' }).click();
  await expect(page.locator('#import-runs').getByRole('button', { name: 'Cancel' })).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#import-runs')).toContainText('cancelled');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.locator('#import-runs')).toContainText('pending');
  const runs = await (await page.request.get('/api/imports')).json();
  const processed = await page.request.post(`/fixture/process-imports?run_id=${runs[0].id}`);
  expect((await processed.json()).processed).toBe(true);
  await expect(page.locator('#import-runs')).toContainText('completed · 1 pages imported');
});
