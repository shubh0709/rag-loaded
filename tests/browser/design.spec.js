const { test, expect } = require('@playwright/test');

test('each diagram box opens its explanation and restores focus when closed', async ({ page }) => {
  await page.goto('/design');
  const box = page.locator('#chat-request button[data-component="Chat service"]');
  await box.click();

  const drawer = page.getByRole('dialog', { name: 'Chat service' });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'What it is', exact: true })).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'What it does', exact: true })).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'What it does not do', exact: true })).toBeVisible();
  await expect(drawer.getByRole('heading', { name: 'How it plays out', exact: true })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(box).toBeFocused();

  await page.locator('.design-sidebar a[href="#diagnostics"]').click();
  await expect(page.locator('#diagnostics-example .journey-step')).toHaveCount(6);
  await expect(page.locator('#diagnostics-example')).toContainText('GET /api/chat');
  await expect(page.locator('#diagnostics-example')).toContainText('POST /api/chat');
  await expect(page.locator('.decision-map')).toContainText('Valid selected source citation');
});

test('a failed chat turn links to its request and response diagram', async ({ page }) => {
  await page.route('**/api/chat', async (route) => {
    if (route.request().method() === 'POST') {
      await route.fulfill({ headers: { 'X-Trace-ID': 'test-trace-123' }, json: {
        conversation_id: '00000000-0000-4000-8000-000000000001',
        status: 'insufficient_evidence',
        answer: 'Example citation failure.',
        citations: [],
      } });
    } else {
      await route.fulfill({ json: [] });
    }
  });
  await page.goto('/chat');
  await page.getByRole('textbox', { name: 'Question' }).fill('How do you do 3?');
  await page.getByRole('button', { name: 'Ask' }).click();
  await expect(page.locator('.chat-trace-id')).toHaveText('Trace ID: test-trace-123');
  await page.getByRole('link', { name: 'See how this response was produced' }).click();
  await expect(page).toHaveURL(/\/design#diagnostics$/);
  await expect(page.locator('#diagnostics-example')).toBeVisible();
});
