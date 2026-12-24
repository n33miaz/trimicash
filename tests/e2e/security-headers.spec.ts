import { expect, test } from '@playwright/test';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve, sep } from 'node:path';
import { openLogin, submitLogin } from './enter-demo';

// Serves the production build with the headers of vercel.json, because the
// dev server neither sends them nor produces the same index.html
const DIST = resolve('dist/trimicash/browser');
const ROUTES = [
  '/',
  '/cash-flow',
  '/cash-flow-report',
  '/accounts-payable',
  '/accounts-receivable',
  '/bank-integration',
  '/alerts',
  '/settings',
];
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html; charset=utf-8',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

interface HeaderRule {
  source: string;
  headers: { key: string; value: string }[];
}

let server: Server;
let origin: string;

test.skip(!process.env['CI'] && !existsSync(DIST), 'needs `npm run build` first');

test.beforeAll(async () => {
  const rules = (JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: HeaderRule[] })
    .headers;

  server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const asset = resolve(join(DIST, decodeURIComponent(pathname)));
    const isAsset = asset.startsWith(DIST + sep) && existsSync(asset) && statSync(asset).isFile();
    const file = isAsset ? asset : join(DIST, 'index.html');

    for (const rule of rules) {
      if (!new RegExp(`^${rule.source}$`).test(pathname)) continue;
      for (const { key, value } of rule.headers) response.setHeader(key, value);
    }
    response.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
    response.end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

test.afterAll(() => {
  server?.closeAllConnections();
  server?.close();
});

test('envia os cabeçalhos de segurança em todas as rotas', async ({ request }) => {
  for (const route of ['/', '/auth/login']) {
    const headers = (await request.get(origin + route)).headers();
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  }
});

test('a versão publicada funciona sem violar a política de conteúdo', async ({ page }) => {
  const violations: string[] = [];
  page.on('console', (message) => {
    if (/content security policy/i.test(message.text())) violations.push(message.text());
  });

  await openLogin(page, origin);
  // The build loads the full stylesheet through an inline onload handler
  await expect(page.locator('link[rel="stylesheet"][href^="styles"]')).toHaveAttribute(
    'media',
    'all'
  );
  await submitLogin(page);

  for (const route of ROUTES) {
    await page.goto(origin + route);
    await expect(page.getByRole('heading').first()).toBeVisible();
  }

  await page.goto(`${origin}/cash-flow-report`);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exportar Excel' }).click();
  expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);

  expect(violations).toEqual([]);
});
