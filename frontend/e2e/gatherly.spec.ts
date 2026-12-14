import { test, expect } from '@playwright/test';

test.describe('Gatherly Full-Stack E2E (Midnight Electric UI, All Roles & Mutations)', () => {
  test('1. Guest browses Home, Discover, Map, Event Details with zero 401/page errors & toggles theme', async ({ page }) => {
    const failed401s: string[] = [];
    const pageErrors: string[] = [];
    page.on('response', (res) => {
      if (res.status() === 401) failed401s.push(res.url());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Where Top Engineers/i })).toBeVisible();
    await expect(page.getByText('Hottest Meetups on Gatherly')).toBeVisible();
    await expect(page.getByText('FLAGSHIP MEETUP PASS')).toBeVisible();

    // Theme toggle Dark (default) -> Light -> Dark
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByLabel('Toggle color mode').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByLabel('Toggle color mode').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Navigate to Discover & toggle Map view
    await page.getByRole('link', { name: /Explore Meetups/i }).first().click();
    await expect(page).toHaveURL(/\/activities/);
    await expect(page.getByPlaceholder(/Search meetups by title/i)).toBeVisible();

    await page.getByRole('button', { name: 'Map' }).click();
    await expect(page.locator('.leaflet-container')).toBeVisible();
    await page.getByRole('button', { name: 'Cards' }).click();

    // Open an event details page as guest
    await page.getByText('NestJS Production Architecture & Distributed Queues').first().click();
    await expect(page).toHaveURL(/\/activities\//);
    await expect(page.getByRole('link', { name: /Sign In to Register/i })).toBeVisible();

    // Protected route redirects guest cleanly to /login
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);

    expect(failed401s).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('2. Attendee signs in via 1-click Demo, joins waitlist, posts live Q&A, checks QR tickets & profile', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login');
    await expect(page.getByRole('heading', { name: /One-Click Demo Roles/i })).toBeVisible();

    const attendeeCard = page.locator('.MuiPaper-root', { hasText: 'user@gatherly.dev' }).last();
    await attendeeCard.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/activities/);

    // Check QR Ticket Wallet shows seeded ticket
    await page.goto('/tickets');
    await expect(page.getByRole('heading', { name: /My Tickets/i })).toBeVisible();
    await expect(page.getByText('GATHERLY-DEMO-2026')).toBeVisible();

    // Open full Austin event and toggle waitlist join + leave
    await page.goto('/activities');
    await page.getByText('Zero-Trust API Security, Passkeys & Token Rotation').first().click();
    await expect(page).toHaveURL(/\/activities\//);

    const joinWaitlistBtn = page.getByRole('button', { name: /Join FIFO Waitlist/i });
    if (await joinWaitlistBtn.isVisible()) {
      await joinWaitlistBtn.click();
      await expect(page.getByRole('button', { name: /Leave Waitlist/i })).toBeVisible();
      await page.getByRole('button', { name: /Leave Waitlist/i }).click();
      await expect(page.getByRole('button', { name: /Join FIFO Waitlist/i })).toBeVisible();
    }

    // Post a live Q&A comment
    const commentText = `Playwright live Q&A check ${Date.now()}`;
    await page.getByPlaceholder(/Ask the speaker a question/i).fill(commentText);
    await page.getByRole('button', { name: 'Post' }).click();
    await expect(page.getByText(commentText)).toBeVisible();

    // Visit profile page
    await page.goto('/profiles/sara_dev');
    await expect(page.getByRole('heading', { name: 'Sara Patel', exact: true })).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('3. Organizer creates an event and verifies door check-in desk', async ({ page }) => {
    await page.goto('/login');
    const orgCard = page.locator('.MuiPaper-root', { hasText: 'organizer@gatherly.dev' }).last();
    await orgCard.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/activities/);

    await page.goto('/createActivity');
    await expect(page.getByRole('heading', { name: /Host a New Developer Event/i })).toBeVisible();

    const uniqueTitle = `Playwright NestJS Meetup ${Date.now()}`;
    await page.getByLabel('Event Title').fill(uniqueTitle);
    await page
      .getByLabel('Description')
      .fill('End-to-end verified Gatherly developer workshop covering NestJS, Prisma, and Redis.');
    await page.getByRole('button', { name: /Publish Event/i }).click();

    await expect(page).toHaveURL(/\/activities\//);
    await expect(page.getByRole('heading', { name: uniqueTitle })).toBeVisible();

    await page.goto('/tickets');
    await expect(page.getByText('Organizer Door Check-In Desk')).toBeVisible();
  });

  test('4. Admin accesses Admin Control Center KPIs, Track Analytics, RBAC Checkboxes & Audit Logs', async ({ page }) => {
    await page.goto('/login');
    const adminCard = page.locator('.MuiPaper-root', { hasText: 'admin@gatherly.dev' }).last();
    await adminCard.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL(/\/activities/);

    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /Admin Control Center/i })).toBeVisible();
    await expect(page.getByText('Track Attendance & Revenue Analytics')).toBeVisible();
    await expect(page.getByText('admin@gatherly.dev')).toBeVisible();

    await page.getByRole('tab', { name: /Orders & Refunds/i }).click();
    await expect(page.getByText('GATHERLY-DEMO-2026')).toBeVisible();

    await page.getByRole('tab', { name: /Audit Logs/i }).click();
    await expect(page.getByRole('columnheader', { name: 'Action' })).toBeVisible();
  });
});
