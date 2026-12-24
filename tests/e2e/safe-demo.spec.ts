import { expect, test, type Page } from '@playwright/test';
import { openLogin, submitLogin } from './enter-demo';

const TYPED_PASSWORD = 'typed-Secret-123';

function storedValues(page: Page): Promise<string> {
  return page.evaluate(() =>
    JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)])
  );
}

test('login avisa que é demonstração e não guarda a senha digitada', async ({ page }) => {
  await openLogin(page);

  await expect(page.getByRole('note')).toContainText('Não use uma senha real');
  await expect(page.getByLabel('Senha')).not.toHaveValue('Teste Demo');

  await page.getByLabel('Senha').fill(TYPED_PASSWORD);
  await submitLogin(page);

  expect(await storedValues(page)).not.toContain(TYPED_PASSWORD);
});

test('visitante da versão antiga tem a senha guardada apagada ao abrir', async ({ page }) => {
  await openLogin(page);
  await page.evaluate((password) => {
    localStorage.setItem(
      'trimicash:demoCredentials',
      JSON.stringify({ name: 'Teste Demo', email: 'teste@example.com', password })
    );
  }, TYPED_PASSWORD);

  await page.goto('/');

  await expect(page.getByLabel('Senha')).toBeVisible();
  await expect(page.getByLabel('Senha')).not.toHaveValue(TYPED_PASSWORD);
  expect(await storedValues(page)).not.toContain(TYPED_PASSWORD);
});

test('Open Finance avisa que a conexão com bancos é simulada', async ({ page }) => {
  await openLogin(page);
  await submitLogin(page);

  await page.goto('/bank-integration');

  await expect(page.getByRole('note')).toContainText('não há conexão real com bancos');
});
