import { chromium } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE_URL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000';
const API_URL = process.env.PLAYWRIGHT_API_URL || 'http://localhost:5000';
const OUT_DIR = path.resolve(__dirname, '../../docs/screenshots');

fs.mkdirSync(OUT_DIR, { recursive: true });

async function run() {
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROME_PATH
      ? { executablePath: process.env.PLAYWRIGHT_CHROME_PATH }
      : undefined,
  );
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const page = await context.newPage();

  const waitSettle = async () => {
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(700);
  };

  // 1. Home (Midnight Electric Dark Default)
  await page.goto(`${BASE_URL}/`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'home-dark.png'), fullPage: false });

  // 2. Home (Light Mode Toggle)
  await page.getByLabel('Toggle color mode').click();
  await page.mouse.move(10, 10);
  await page.waitForTimeout(450);
  await page.screenshot({ path: path.join(OUT_DIR, 'home-light.png'), fullPage: false });
  await page.getByLabel('Toggle color mode').click();
  await page.mouse.move(10, 10);
  await page.waitForTimeout(300);

  // 3. Discover Cards + Mini-Calendar Sidebar
  await page.goto(`${BASE_URL}/activities`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'discover.png'), fullPage: false });

  // 4. Discover Global Map
  await page.getByRole('button', { name: 'Map' }).click();
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT_DIR, 'discover-map.png'), fullPage: false });
  await page.getByRole('button', { name: 'Cards' }).click();
  await page.waitForTimeout(400);

  // 5. Event Details + Live Q&A
  await page.getByText('NestJS Production Architecture & Distributed Queues').first().click();
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'event-details.png'), fullPage: false });

  // 6. Sign In with 1-Click Demo Roles
  await page.goto(`${BASE_URL}/login`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'login.png'), fullPage: false });

  // Sign in as Attendee -> Tickets QR Wallet & Profile
  const attendeeCard = page.locator('.MuiPaper-root', { hasText: 'user@gatherly.dev' }).last();
  await attendeeCard.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL(/\/activities/);

  await page.goto(`${BASE_URL}/tickets`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'tickets-qr.png'), fullPage: false });

  await page.goto(`${BASE_URL}/profiles/maya_organizer`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'profile.png'), fullPage: false });

  // Sign in as Admin -> Admin Control Center
  await page.goto(`${BASE_URL}/login`);
  await waitSettle();
  const adminCard = page.locator('.MuiPaper-root', { hasText: 'admin@gatherly.dev' }).last();
  await adminCard.getByRole('button', { name: 'Sign In' }).click();
  await page.waitForURL(/\/activities/);

  await page.goto(`${BASE_URL}/admin`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'admin-dashboard.png'), fullPage: false });

  // 7. Create Event Studio
  await page.goto(`${BASE_URL}/createActivity`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'create-event.png'), fullPage: false });

  // 8. Swagger OpenAPI Docs
  await page.goto(`${API_URL}/docs`);
  await waitSettle();
  await page.screenshot({ path: path.join(OUT_DIR, 'swagger-api.png'), fullPage: false });

  await browser.close();
  console.log(`Captured screenshots into ${OUT_DIR}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
