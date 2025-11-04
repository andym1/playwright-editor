import { test, expect } from '@playwright/test';

import { TestSettings } from '../test-helpers/utils/TestSettings';
test('test @demo2test', async ({ page }) => {
  const orcaTestSettings = new TestSettings('demo2test');
  await page.goto('https://qafreelancer--orca-core.asia-east1.hosted.app/');
  await page.getByRole('button', { name: 'Sign Up as QA Engineer' }).click();

  // Verify we're on the profile creation page
  await expect(page.getByRole('heading', { name: 'Create Your QA Engineer Profile', level: 1 })).toBeVisible();
  await expect(page.getByText('Join our platform and start earning extra income with your QA skills')).toBeVisible();
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Basic Information', level: 2 })).toBeVisible();

  // Fill required form fields
  await page.getByRole('textbox', { name: 'Email Address *' }).fill(orcaTestSettings.get('Email Address *')) /* orca-selector: Email Address * */;
  await page.getByRole('textbox', { name: 'Full Name *' }).fill(orcaTestSettings.get('Full Name *')) /* orca-selector: Full Name * */;
  
  // Fill optional location field
  await page.getByRole('textbox', { name: 'Location' }).fill(orcaTestSettings.get('Location')) /* orca-selector: Location */;

  // Verify helper text is visible
  await expect(page.getByText('This helps employers find local talent')).toBeVisible();

  // After filling required fields, the Next button should become enabled
  // await expect(page.getByRole('button', { name: 'Next' })).toBeEnabled(); // Enable in live script for state verification
  
  // Click Next to proceed to step 2
  await page.getByRole('button', { name: 'Next' }).click();
});

