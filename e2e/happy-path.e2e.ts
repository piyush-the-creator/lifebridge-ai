import { expect, test } from '@playwright/test';

/**
 * Core judge flow: flood example -> Analyze -> urgency banner and
 * verified contacts -> Hindi interface.
 *
 * `vite preview` serves only the static build; the `/api/analyze`
 * Vercel serverless function is not part of it. The request is
 * therefore intercepted and answered with the same deterministic
 * demo-mode payload the function returns when no GEMINI_API_KEY is
 * configured (`source: 'demo'`, flood sample). The function itself,
 * including demo mode and rate limiting, is covered by the unit tests
 * in api/. Everything asserted below — example fill, urgency banner,
 * verified-directory contacts, language switch — is the real UI.
 */
const DEMO_RESPONSE = {
  source: 'demo',
  analysis: {
    incidentType: 'flood',
    urgency: 'high',
    urgencyReason:
      'Water is entering homes and still rising, which can quickly trap residents and cut off escape routes.',
    summary:
      'Heavy rain has flooded the area and water is entering ground-floor homes. Families should move to higher ground and switch off electricity before water reaches wiring and appliances.',
    reportedFacts: [
      'Water has entered ground-floor homes.',
      'Rain is continuing and the water level is rising.',
    ],
    risks: ['Electric shock if water reaches live wiring or appliances.'],
    immediateActions: [
      'Call 112 if anyone is trapped, injured, or in immediate danger.',
      'Move everyone to the highest safe floor or to higher ground.',
    ],
    nextActions: ['Inform neighbours and check on elderly residents nearby.'],
    donts: ['Do not walk or drive through moving floodwater.'],
    missingInfoQuestions: [
      'What is the exact location and the nearest landmark?',
    ],
    resourceCategories: ['emergency', 'disaster', 'ambulance'],
    detectedLanguage: 'en',
  },
};

test('flood example leads to urgency, verified contacts and Hindi UI', async ({
  page,
}) => {
  await page.route('**/api/analyze', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(DEMO_RESPONSE),
    });
  });

  await page.goto('/');

  await page
    .getByRole('button', { name: 'Try the flood example', exact: true })
    .click();
  await expect(
    page.getByRole('textbox', { name: /Describe the problem/ }),
  ).not.toHaveValue('');

  await page
    .getByRole('button', { name: 'Analyze and get action plan', exact: true })
    .click();

  // Urgency banner from the structured triage result.
  const analysis = page.getByRole('region', { name: 'AI Analysis' });
  await expect(analysis.getByText('Urgency: High')).toBeVisible();
  // Demo mode is labelled honestly, never presented as live AI.
  await expect(page.getByText(/Demo mode:/)).toBeVisible();

  // Verified contacts come from the directory: 112 as a tap-to-call link.
  const resources = page.getByRole('region', { name: 'Resource Connection' });
  const emergencyLink = resources.getByRole('link', { name: /Call .*112/ });
  await expect(emergencyLink).toBeVisible();
  await expect(emergencyLink).toHaveAttribute('href', 'tel:112');

  // Report history records the completed analysis in this browser.
  await expect(
    page.getByRole('heading', { name: 'Report history' }),
  ).toBeVisible();

  // Switch the whole interface to Hindi.
  await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'संकट बताइए। स्पष्ट योजना पाइए।' }),
  ).toBeVisible();
  await expect(
    page
      .getByRole('region', { name: 'AI विश्लेषण (AI Analysis)' })
      .getByText(/तात्कालिकता/),
  ).toBeVisible();
});
