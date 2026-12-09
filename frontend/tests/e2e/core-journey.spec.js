import { expect, test } from '@playwright/test';

const BACKEND_E2E_URL = 'http://127.0.0.1:5055';
const MINIMAL_PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n',
  'utf8'
);

test.describe('Phase 14: Core End-to-End Career Journey (TASK-051)', () => {
  test.setTimeout(90000);
  test('AC-039 / AC-040: Register -> Verify -> Onboard -> Resume -> Skills -> Assessment -> Interview -> Roadmap -> Jobs -> Tracker -> CRS + Dark/Mobile', async ({
    page,
    request,
  }) => {
    const consoleErrors = [];
    const pageErrors = [];
    const serverErrors = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });
    page.on('response', (res) => {
      if (res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    const uniqueEmail = `e2e.user.${Date.now()}@example.com`;
    const password = 'E2eStrongPassword!99';

    // 1. Register
    await page.goto('/register');
    await page.fill('#register-fullName', 'E2E Candidate');
    await page.fill('#register-email', uniqueEmail);
    await page.fill('#register-password', password);
    await page.click('button[type="submit"]');

    await expect(page).toHaveURL(/\/verify-email/);

    // 2. Verify email using token captured by E2E harness
    const tokenRes = await request.get(
      `${BACKEND_E2E_URL}/_e2e/token?email=${encodeURIComponent(uniqueEmail)}`
    );
    expect(tokenRes.ok()).toBe(true);
    const { token } = await tokenRes.json();
    expect(token).toBeTruthy();

    await page.goto(`/verify-email?token=${encodeURIComponent(token)}`);
    await expect(page.getByText('Your email address has been verified!')).toBeVisible();
    await page.getByRole('link', { name: 'Proceed to Sign In' }).click();
    await expect(page).toHaveURL(/\/login/);

    // 3. Login -> routes automatically to Onboarding
    await page.fill('#login-email', uniqueEmail);
    await page.fill('#login-password', password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/onboarding/);

    // 4. Complete 3-step Onboarding
    await page.locator('form button[aria-pressed]').first().click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Finish setup' }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 5. Upload Resume -> View ATS report
    await page.goto('/resumes');
    await page.setInputFiles('#resume-file-input', {
      name: 'e2e-resume.pdf',
      mimeType: 'application/pdf',
      buffer: MINIMAL_PDF_BYTES,
    });
    await page.fill('#resume-title-input', 'E2E Engineer Resume');
    await page.getByRole('button', { name: 'Upload & Analyze Resume' }).click();
    await expect(page.getByText('78').first()).toBeVisible({ timeout: 15000 });

    // 6. Skill Gap Analyzer
    await page.goto('/skills');
    await expect(page.getByRole('heading', { name: 'Skill Gap Analyzer' })).toBeVisible();
    await page.getByRole('button', { name: 'Recalculate Gaps' }).click();
    await expect(page.getByText(/Compatibility/i).first()).toBeVisible();

    // 7. Timed Assessment
    await page.goto('/assessments');
    await page.getByRole('button', { name: 'Start Timed Assessment' }).first().click();
    await page.locator('button[aria-pressed]').first().click();
    await page.getByRole('button', { name: 'Submit Assessment' }).click();
    await expect(
      page.getByRole('heading', { name: 'Assessment Results & Explanations' })
    ).toBeVisible();

    // 8. Mock Interview
    await page.goto('/interviews');
    await page.getByRole('button', { name: 'Start Interview' }).click();
    await expect(page.locator('#interview-answer-editor')).toBeVisible({ timeout: 10000 });
    await page.fill(
      '#interview-answer-editor',
      'I verify query plans with explain(), add compound indexes following the ESR rule, and validate latency under load tests.'
    );
    await page.getByRole('button', { name: 'Submit Answer' }).click();
    await expect(page.getByText('83/100').first()).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Complete Session' }).click();
    await expect(page.getByText('completed').first()).toBeVisible({ timeout: 10000 });

    // 9. Personalized Learning Roadmap
    await page.goto('/roadmap');
    await page.getByRole('button', { name: 'Generate Roadmap' }).click();
    await expect(page.getByText(/Week 1:/i).first()).toBeVisible({ timeout: 15000 });
    await page.getByRole('checkbox', { name: /Review Docker multi-stage builds/i }).click();
    await expect(page.getByText(/Completed 1 of/i)).toBeVisible();

    // 10. Jobs & Application Tracker
    await page.goto('/jobs');
    await expect(page.getByText(/Demo Data/i).first()).toBeVisible();
    await page
      .getByRole('button', { name: /^Save\s+/i })
      .first()
      .click();

    await page.goto('/applications');
    await page.fill('#app-company-input', 'Northstar Labs');
    await page.fill('#app-role-input', 'Backend Intern');
    await page.getByRole('button', { name: 'Add Card' }).click();
    await expect(page.getByText('Northstar Labs')).toBeVisible();

    // Keyboard-accessible dropdown stage move
    await page
      .locator('select[aria-label*="Northstar Labs" i], select')
      .last()
      .selectOption('interview_scheduled');
    await expect(page.getByText('Northstar Labs')).toBeVisible();

    // 11. Verify Career Readiness Score updated & check Dark Mode + Mobile viewport
    await page.goto('/readiness');
    await page.getByRole('button', { name: 'Recalculate Now' }).click();
    await expect(page.getByText(/Not Evaluated/i).first()).toBeVisible();
    await expect(page.getByText(/Preparation/i).first()).toBeVisible();

    // Switch to Dark theme
    await page.getByRole('button', { name: /Switch to dark theme/i }).click();
    const hasDarkClass = await page.evaluate(() =>
      document.documentElement.classList.contains('dark')
    );
    expect(hasDarkClass).toBe(true);

    // Check mobile viewport (375x812) renders cleanly without horizontal overflow
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(1);

    expect(serverErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
