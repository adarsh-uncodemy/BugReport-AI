import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { analyzeFailure } from './analyzer.js';
import { updateStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EVIDENCE_DIR = path.resolve(__dirname, '../storage/evidence');
const makeId = (prefix) => `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    const error = new Error(message);
    error.expected = String(expected);
    error.actual = String(actual);
    throw error;
  }
}

async function captureFailure(page, error, evidencePath) {
  let screenshotUrl = null;
  try {
    await page.screenshot({ path: evidencePath, fullPage: true, animations: 'disabled', timeout: 7000 });
    screenshotUrl = `/evidence/${path.basename(evidencePath)}`;
  } catch (screenshotError) {
    console.warn('Could not capture screenshot:', screenshotError.message);
  }
  return screenshotUrl;
}

export async function runDemoSuite(baseUrl) {
  await fs.mkdir(EVIDENCE_DIR, { recursive: true });
  const runId = makeId('RUN');
  const startedAt = new Date().toISOString();
  const startedClock = Date.now();
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
  } catch (error) {
    const setupError = new Error('Playwright Chromium is not installed. Run "npm run setup:browser" and try again. Details: ' + error.message);
    setupError.statusCode = 503;
    throw setupError;
  }

  const testCases = [
    {
      name: 'Login with valid credentials',
      description: 'Verify that a user can sign in with valid demo credentials and reach the welcome state.',
      steps: ['Open the demo login page.', 'Enter qa@demo.com as the email address.', 'Enter the valid demo password.', 'Select the Sign in button.', 'Verify that the welcome panel is visible.'],
      expected: 'A welcome panel should appear and confirm that the user is signed in.',
      run: async (page) => {
        await page.goto(`${baseUrl}/demo`, { waitUntil: 'domcontentloaded' });
        await page.locator('#email').fill('qa@demo.com');
        await page.locator('#password').fill('DemoPass123!');
        await page.locator('#login').click();
        await page.locator('#welcome').waitFor({ state: 'visible', timeout: 4000 });
        return 'Welcome panel became visible after successful sign-in.';
      }
    },
    {
      name: 'Invalid login validation',
      description: 'Verify that the login form provides clear feedback when credentials are incorrect.',
      steps: ['Open the demo login page.', 'Enter an unregistered email address.', 'Enter an incorrect password.', 'Select the Sign in button.', 'Verify that the invalid-credentials message is shown.'],
      expected: 'The page should show an Invalid credentials message and should not sign the user in.',
      run: async (page) => {
        await page.goto(`${baseUrl}/demo`, { waitUntil: 'domcontentloaded' });
        await page.locator('#email').fill('wrong@example.com');
        await page.locator('#password').fill('WrongPass123!');
        await page.locator('#login').click();
        await page.locator('#login-error').waitFor({ state: 'visible', timeout: 3000 });
        return 'Invalid-credentials feedback was displayed correctly.';
      }
    },
    {
      name: 'Dashboard data loads successfully',
      description: 'Verify that the dashboard can retrieve its summary data from the dashboard API.',
      steps: ['Open the demo login page.', 'Select Load dashboard data.', 'Wait for the dashboard API response.', 'Verify that the API responds successfully.'],
      expected: 'The dashboard API should return HTTP 200 with a dashboard summary.',
      run: async (page) => {
        await page.goto(`${baseUrl}/demo`, { waitUntil: 'domcontentloaded' });
        const responsePromise = page.waitForResponse((response) => response.url().includes('/api/demo/dashboard'));
        await page.locator('#load-dashboard').click();
        const response = await responsePromise;
        assertEqual(response.status(), 200, 'Dashboard API did not return a successful response.');
        return `Dashboard API returned HTTP ${response.status()}.`;
      }
    },
    {
      name: 'Product search returns matching results',
      description: 'Verify that the demo product search returns a matching item for a known query.',
      steps: ['Open the demo login page.', 'Enter laptop in the product search field.', 'Select Search.', 'Verify that the Laptop Pro result is displayed.'],
      expected: 'A matching Laptop Pro product result should be displayed.',
      run: async (page) => {
        await page.goto(`${baseUrl}/demo`, { waitUntil: 'domcontentloaded' });
        await page.locator('#search').fill('laptop');
        await page.locator('#search-button').click();
        await page.locator('#search-result').getByText('Laptop Pro').waitFor({ state: 'visible', timeout: 3000 });
        return 'The Laptop Pro result was displayed for the laptop query.';
      }
    },
    {
      name: 'Password reset request is accepted',
      description: 'Verify that the password reset service accepts a valid reset request.',
      steps: ['Open the demo login page.', 'Select Send password reset link.', 'Wait for the reset service response.', 'Verify that the request is accepted.'],
      expected: 'The password reset request should be accepted with HTTP 200.',
      run: async (page) => {
        await page.goto(`${baseUrl}/demo`, { waitUntil: 'domcontentloaded' });
        const responsePromise = page.waitForResponse((response) => response.url().includes('/api/demo/reset'));
        await page.locator('#reset').click();
        const response = await responsePromise;
        assertEqual(response.status(), 200, 'Password reset service did not accept the request.');
        return `Password reset service returned HTTP ${response.status()}.`;
      }
    }
  ];

  const results = [];
  for (const testCase of testCases) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const consoleErrors = [];
    const networkErrors = [];
    page.on('pageerror', (error) => consoleErrors.push({ message: error.message }));
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push({ message: message.text() });
    });
    page.on('requestfailed', (request) => networkErrors.push({ url: request.url(), message: request.failure()?.errorText || 'Request failed' }));

    const testStarted = Date.now();
    let status = 'passed';
    let errorMessage = null;
    let expected = testCase.expected;
    let actual = 'Test completed successfully.';
    let screenshot = null;
    let stack = null;

    try {
      actual = await testCase.run(page);
    } catch (error) {
      status = 'failed';
      errorMessage = error.message;
      expected = error.expected || testCase.expected;
      actual = error.actual || error.message;
      stack = error.stack || null;
      screenshot = await captureFailure(page, error, path.join(EVIDENCE_DIR, `${runId}-${results.length + 1}.png`));
    }

    results.push({
      name: testCase.name,
      description: testCase.description,
      status,
      durationMs: Date.now() - testStarted,
      expected,
      actual,
      error: errorMessage,
      stack,
      steps: testCase.steps,
      screenshot,
      consoleErrors,
      networkErrors,
      browser: 'Chromium',
      platform: process.platform,
      url: `${baseUrl}/demo`
    });
    await page.close();
  }

  await browser.close();

  const failedResults = results.filter((result) => result.status === 'failed');
  const generatedReports = [];
  for (const failure of failedResults) {
    const aiResult = await analyzeFailure(failure);
    const report = {
      id: makeId('BUG'),
      runId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      status: 'Open',
      testName: failure.name,
      testDurationMs: failure.durationMs,
      environment: { browser: failure.browser, platform: failure.platform, url: failure.url },
      evidence: { screenshot: failure.screenshot, consoleErrors: failure.consoleErrors, networkErrors: failure.networkErrors },
      rawError: failure.error,
      stackTrace: failure.stack,
      ...aiResult
    };
    generatedReports.push(report);
  }

  const durationMs = Date.now() - startedClock;
  const runRecord = {
    id: runId,
    startedAt,
    completedAt: new Date().toISOString(),
    durationMs,
    total: results.length,
    passed: results.filter((item) => item.status === 'passed').length,
    failed: failedResults.length,
    reportsGenerated: generatedReports.length,
    results
  };

  await updateStore((data) => {
    data.runs.unshift(runRecord);
    data.reports.unshift(...generatedReports);
    data.runs = data.runs.slice(0, 50);
    data.reports = data.reports.slice(0, 250);
  });

  return { run: runRecord, reports: generatedReports };
}
