import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const BACKEND_E2E_URL = 'http://127.0.0.1:5055';

const PUBLIC_ROUTES = ['/', '/login', '/register'];
const AUTHENTICATED_ROUTES = [
  '/dashboard',
  '/readiness',
  '/resumes',
  '/skills',
  '/jobs',
  '/interviews',
  '/assessments',
  '/roadmap',
  '/assistant',
  '/applications',
  '/notifications',
  '/settings',
  '/admin',
];

async function runAxeAudit(page, routePath) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious'
  );
  return { routePath, seriousOrCritical };
}

test.describe('Phase 14: WCAG 2.2 AA Accessibility, Reduced Motion & Responsive Audit (TASK-052)', () => {
  test.setTimeout(120000);
  test('AC-037 / AC-038: Zero critical/serious Axe violations in Light & Dark modes and zero overflow at 320px/768px/1440px', async ({
    page,
    request,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // Audit public routes in Light mode
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      const { seriousOrCritical } = await runAxeAudit(page, `light:${route}`);
      expect(seriousOrCritical, `Axe violations on ${route} (light)`).toEqual([]);

      for (const width of [320, 768, 1440]) {
        await page.setViewportSize({ width, height: 840 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        );
        expect(overflow, `Horizontal overflow at ${width}px on ${route}`).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }

    // Create & authenticate admin user to audit all protected & admin routes
    const adminEmail = `a11y.admin.${Date.now()}@example.com`;
    const password = 'A11yStrongPassword!99';

    await page.goto('/register');
    await page.fill('#register-fullName', 'Accessibility Auditor');
    await page.fill('#register-email', adminEmail);
    await page.fill('#register-password', password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/verify-email/);

    const tokenRes = await request.get(
      `${BACKEND_E2E_URL}/_e2e/token?email=${encodeURIComponent(adminEmail)}`
    );
    const { token } = await tokenRes.json();
    await request.post(`${BACKEND_E2E_URL}/_e2e/promote-admin`, {
      data: { email: adminEmail },
    });

    await page.goto(`/verify-email?token=${encodeURIComponent(token)}`);
    await page.getByRole('link', { name: 'Proceed to Sign In' }).click();
    await page.fill('#login-email', adminEmail);
    await page.fill('#login-password', password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    await page.locator('form button[aria-pressed]').first().click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Finish setup' }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Check Light + Dark Axe & 320/768/1440 responsiveness across all protected & admin routes
    for (const theme of ['light', 'dark']) {
      if (theme === 'dark') {
        await page.getByRole('button', { name: /Switch to dark theme/i }).click();
      }

      for (const route of AUTHENTICATED_ROUTES) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();

        const { seriousOrCritical } = await runAxeAudit(page, `${theme}:${route}`);
        expect(seriousOrCritical, `Axe violations on ${route} (${theme})`).toEqual([]);

        if (theme === 'light') {
          for (const width of [320, 768, 1440]) {
            await page.setViewportSize({ width, height: 840 });
            const overflow = await page.evaluate(
              () => document.documentElement.scrollWidth - window.innerWidth
            );
            expect(overflow, `Horizontal overflow at ${width}px on ${route}`).toBeLessThanOrEqual(
              1
            );
          }
        }
      }
    }
  });
});
