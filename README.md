# BugReport AI — Automated Bug Report Generator

A responsive QA dashboard that runs a real Playwright demo suite, collects failed-test evidence, uses AI-assisted analysis to draft structured bug reports, and lets a QA engineer review, edit, approve, filter, and export those reports.

## Highlights

- **Real browser automation:** Playwright launches Chromium and runs five repeatable end-to-end scenarios against the bundled QA Sandbox.
- **Failure evidence:** Captures the failed assertion, stack trace, browser/platform context, browser console and network errors, and a screenshot for each failed scenario.
- **AI-assisted reports:** Creates a structured report with title, description, reproduction steps, expected/actual result, severity, priority, likely cause, and recommended next steps.
- **Works without an AI key:** A built-in local rules engine handles the demo failures. Optionally enable OpenAI analysis with a backend environment variable.
- **Report workflow:** Search and filter reports, edit fields, change status, approve, delete, and inspect evidence.
- **Exports:** Export the currently filtered report list as CSV or all reports as JSON.
- **Responsive UI:** Desktop sidebar, compact mobile navigation, dashboard charts, run history, and detail modal.
- **No database server required:** Report and run data are persisted in `server/data/db.json`.

## Requirements

- Node.js 20.19+ or 22.12+ recommended
- npm
- Internet access for the first dependency install and Playwright Chromium download

## Run locally (Windows, macOS, or Linux)

**Windows quick start:** extract the ZIP and double-click `START-WINDOWS.bat`. It checks for Node.js, installs dependencies and the Playwright browser when needed, then starts the app.

**Manual setup (all platforms):** extract the ZIP and open a terminal in the `bugreport-ai` folder.

1. Install dependencies:

   ```bash
   npm install
   ```

3. Install the Chromium browser used by Playwright:

   ```bash
   npm run setup:browser
   ```

   On a Linux machine missing browser system libraries, run `npx playwright install --with-deps chromium` instead.

4. Start the app:

   ```bash
   npm run dev
   ```

5. Open the frontend at **http://localhost:5173**.

The API runs at `http://localhost:5000`. The bundled sample application is available at `http://localhost:5000/demo` (or `/demo` through the Vite dev server).

## Run the demo workflow

1. Open the dashboard.
2. Select **Run test suite**.
3. Playwright launches Chromium and runs five browser scenarios.
4. Three scenarios are expected to pass and two are deliberately configured to fail in the demo application. These intentional failures demonstrate evidence collection and report generation; they are not failures in the BugReport AI dashboard itself.
5. Open **Bug reports** to inspect the generated reports. Select a report to review the evidence, edit fields, or approve it.
6. Open **Test executions** to expand a run and inspect the individual scenario outcomes.

The two intentional demo failures are:

- Dashboard summary endpoint returns HTTP 500.
- Password reset endpoint returns HTTP 503.

The demo login credentials are `qa@demo.com` / `DemoPass123!`.

## Optional: enable OpenAI analysis

The project runs with local analysis by default. To enable OpenAI-powered natural-language analysis:

1. Copy `.env.example` to `.env` in the project root.
2. Set the following values:

   ```env
   PORT=5000
   AI_PROVIDER=openai
   AI_API_KEY=your_api_key_here
   AI_MODEL=gpt-4o-mini
   ```

3. Restart the server.

Keep `.env` private. The key is used only by the backend and is not exposed to the browser. If the AI provider is unavailable, the app falls back to local analysis.

## Production build

```bash
npm run build
npm start
```

Then open **http://localhost:5000**. The Express server serves the production frontend from `dist` as well as the API and demo app.

## Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start API and Vite frontend together |
| `npm run dev:server` | Start only the Express API |
| `npm run dev:client` | Start only the Vite frontend |
| `npm run setup:browser` | Install Playwright Chromium |
| `npm run build` | Create the production frontend build |
| `npm start` | Serve the production build and API |
| `npm run check` | Check backend JavaScript syntax |

## Project structure

```text
bugreport-ai/
├── index.html
├── package.json
├── vite.config.js
├── .env.example
├── README.md
├── src/
│   ├── App.jsx                 # Dashboard, report management, run history, settings
│   ├── main.jsx
│   ├── styles.css              # Responsive design system
│   └── lib/api.js              # Frontend API helpers
└── server/
    ├── index.js                # Express API and static hosting
    ├── public/demo.html        # Bundled QA Sandbox used by Playwright
    ├── data/db.json            # Local persistent data store
    ├── storage/evidence/       # Failure screenshots
    └── services/
        ├── analyzer.js         # Local and optional OpenAI analysis
        ├── runner.js           # Playwright demo suite and evidence collector
        └── store.js            # JSON persistence
```

## Notes and limitations

- The bundled suite is a demonstration target. To connect your own application, adapt the scenarios in `server/services/runner.js` and point them at a test environment you control.
- A failed automated test is not automatically proof of a product defect. Test-script, environment, data, and flaky-test failures are possible. Review the evidence before approving a report.
- Local JSON storage is suitable for a single-user demo and local project work. For multi-user production deployments, replace it with a database and add authentication, access control, retention rules, and secure evidence storage.
- Screenshots and logs can contain sensitive data. Redact credentials, tokens, and personal information before sending real test output to an external AI provider.
