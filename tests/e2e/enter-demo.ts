import { expect, type Page } from '@playwright/test';

/** Opens the healthy scenario and answers the name dialog; stops at the login form. */
export async function openLogin(page: Page, origin = ''): Promise<void> {
  await page.goto(`${origin}/?seed=healthy`);
  await page.getByLabel('Como podemos te chamar?').fill('Teste Demo');
  await page.getByRole('button', { name: 'Começar' }).click();
}

/** Submits the login form and closes the introduction dialog of the first visit. */
export async function submitLogin(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Entrar$/ }).click();
  await page.getByRole('button', { name: 'Entendi' }).click();
  await expect(page.locator('tc-dashboard-page')).toBeVisible();
}
