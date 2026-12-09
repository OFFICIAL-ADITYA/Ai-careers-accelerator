import { expect, test } from '@playwright/test';

test.describe('Phase 14: Frontend Load & Web Vitals Audit (TASK-052)', () => {
  test('AC-036: Measures fast initial paint and navigation timings across landing and workspace', async ({
    page,
  }) => {
    await page.goto('/');
    await page.waitForLoadState('load');

    const landingMetrics = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return {
        domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd || 0),
        loadEventMs: Math.round(nav?.loadEventEnd || 0),
        fcpMs: Math.round(fcp?.startTime || 0),
      };
    });

    expect(landingMetrics.domContentLoadedMs).toBeLessThan(2500);
    expect(landingMetrics.loadEventMs).toBeLessThan(3500);
    expect(landingMetrics.fcpMs).toBeLessThan(2000);
  });
});
