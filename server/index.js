import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readStore, updateStore } from './services/store.js';
import { runDemoSuite } from './services/runner.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT) || 5000;
const EVIDENCE_DIR = path.resolve(__dirname, 'storage/evidence');
const CLIENT_DIST = path.resolve(__dirname, '../dist');

app.use(express.json({ limit: '2mb' }));
app.use('/evidence', express.static(EVIDENCE_DIR, { maxAge: '1h', fallthrough: false }));
app.get(['/demo', '/demo/'], (_req, res) => res.sendFile(path.resolve(__dirname, 'public/demo.html')));

const makeId = (prefix) => `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
const sortNewest = (a, b) => new Date(b.createdAt || b.startedAt) - new Date(a.createdAt || a.startedAt);

app.get('/api/health', (_req, res) => {
  const keyAvailable = Boolean(process.env.AI_API_KEY);
  res.json({
    ok: true,
    service: 'BugReport AI API',
    aiProvider: process.env.AI_PROVIDER === 'openai' && keyAvailable ? 'OpenAI' : 'Local rules',
    aiKeyConfigured: keyAvailable,
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    demoUrl: '/demo'
  });
});

app.get('/api/dashboard', async (_req, res, next) => {
  try {
    const store = await readStore();
    const reports = store.reports;
    const runs = store.runs;
    const recentRuns = [...runs].sort(sortNewest).slice(0, 6);
    const severityCounts = ['Critical', 'High', 'Medium', 'Low'].map((severity) => ({
      name: severity,
      value: reports.filter((report) => report.severity === severity).length
    }));
    const trend = Array.from({ length: 7 }, (_, index) => {
      const day = new Date();
      day.setDate(day.getDate() - (6 - index));
      const key = day.toISOString().slice(0, 10);
      const count = runs.filter((run) => (run.startedAt || '').slice(0, 10) === key).reduce((sum, run) => sum + run.failed, 0);
      return { day: day.toLocaleDateString('en', { weekday: 'short' }), failures: count };
    });
    res.json({
      stats: {
        totalRuns: runs.length,
        testsExecuted: runs.reduce((sum, run) => sum + run.total, 0),
        passed: runs.reduce((sum, run) => sum + run.passed, 0),
        failed: runs.reduce((sum, run) => sum + run.failed, 0),
        totalReports: reports.length,
        openReports: reports.filter((report) => report.status === 'Open' || report.status === 'In review').length,
        criticalReports: reports.filter((report) => report.severity === 'Critical').length,
        avgDurationMs: runs.length ? Math.round(runs.reduce((sum, run) => sum + run.durationMs, 0) / runs.length) : 0
      },
      recentReports: [...reports].sort(sortNewest).slice(0, 5),
      recentRuns,
      severityCounts,
      trend
    });
  } catch (error) { next(error); }
});

app.get('/api/reports', async (req, res, next) => {
  try {
    const { search = '', status = 'All', severity = 'All', priority = 'All' } = req.query;
    const store = await readStore();
    const normalizedSearch = String(search).toLowerCase();
    const reports = store.reports.filter((report) => {
      const matchesSearch = !normalizedSearch || [report.id, report.title, report.testName, report.summary, report.category].join(' ').toLowerCase().includes(normalizedSearch);
      const matchesStatus = status === 'All' || report.status === status;
      const matchesSeverity = severity === 'All' || report.severity === severity;
      const matchesPriority = priority === 'All' || report.priority === priority;
      return matchesSearch && matchesStatus && matchesSeverity && matchesPriority;
    }).sort(sortNewest);
    res.json({ reports, total: reports.length });
  } catch (error) { next(error); }
});

app.get('/api/reports/:id', async (req, res, next) => {
  try {
    const store = await readStore();
    const report = store.reports.find((item) => item.id === req.params.id);
    if (!report) return res.status(404).json({ message: 'Bug report not found.' });
    res.json({ report });
  } catch (error) { next(error); }
});

app.patch('/api/reports/:id', async (req, res, next) => {
  try {
    const allowedFields = ['title', 'summary', 'severity', 'priority', 'status', 'category', 'expectedResult', 'actualResult', 'probableCause', 'recommendation', 'reproductionSteps'];
    const updates = Object.fromEntries(Object.entries(req.body || {}).filter(([key]) => allowedFields.includes(key)));
    if (updates.reproductionSteps && !Array.isArray(updates.reproductionSteps)) {
      return res.status(400).json({ message: 'Reproduction steps must be an array.' });
    }
    const report = await updateStore((store) => {
      const item = store.reports.find((entry) => entry.id === req.params.id);
      if (!item) return null;
      Object.assign(item, updates, { updatedAt: new Date().toISOString() });
      return item;
    });
    if (!report) return res.status(404).json({ message: 'Bug report not found.' });
    res.json({ report, message: 'Bug report updated.' });
  } catch (error) { next(error); }
});

app.post('/api/reports/:id/approve', async (req, res, next) => {
  try {
    const report = await updateStore((store) => {
      const item = store.reports.find((entry) => entry.id === req.params.id);
      if (!item) return null;
      item.status = 'Approved';
      item.updatedAt = new Date().toISOString();
      return item;
    });
    if (!report) return res.status(404).json({ message: 'Bug report not found.' });
    res.json({ report, message: 'Report approved.' });
  } catch (error) { next(error); }
});

app.delete('/api/reports/:id', async (req, res, next) => {
  try {
    const deleted = await updateStore((store) => {
      const index = store.reports.findIndex((item) => item.id === req.params.id);
      if (index < 0) return false;
      store.reports.splice(index, 1);
      return true;
    });
    if (!deleted) return res.status(404).json({ message: 'Bug report not found.' });
    res.json({ message: 'Bug report deleted.' });
  } catch (error) { next(error); }
});

app.get('/api/runs', async (_req, res, next) => {
  try {
    const store = await readStore();
    res.json({ runs: [...store.runs].sort(sortNewest) });
  } catch (error) { next(error); }
});

app.get('/api/runs/:id', async (req, res, next) => {
  try {
    const store = await readStore();
    const run = store.runs.find((item) => item.id === req.params.id);
    if (!run) return res.status(404).json({ message: 'Test run not found.' });
    res.json({ run });
  } catch (error) { next(error); }
});

app.post('/api/runs/demo', async (_req, res, next) => {
  try {
    const baseUrl = `http://127.0.0.1:${PORT}`;
    const result = await runDemoSuite(baseUrl);
    res.status(201).json({ ...result, message: `${result.run.failed} failed tests analysed and ${result.reports.length} reports generated.` });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    res.status(statusCode).json({ message: error.message || 'Unable to execute demo test suite.' });
  }
});

// These endpoints deliberately simulate service-side failures so the test runner has real failures to diagnose.
app.get('/api/demo/dashboard', (_req, res) => {
  res.status(500).json({ success: false, message: 'Internal Server Error: dashboard aggregation failed.' });
});
app.post('/api/demo/reset', (_req, res) => {
  res.status(503).json({ success: false, message: 'Password reset email service is temporarily unavailable.' });
});

app.get('/api/export/reports', async (_req, res, next) => {
  try {
    const store = await readStore();
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="bugreport-ai-reports.json"');
    res.send(JSON.stringify({ exportedAt: new Date().toISOString(), reports: store.reports }, null, 2));
  } catch (error) { next(error); }
});

if (fs.existsSync(CLIENT_DIST)) {
  app.use(express.static(CLIENT_DIST));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/evidence/') || req.path.startsWith('/demo')) return next();
    res.sendFile(path.join(CLIENT_DIST, 'index.html'));
  });
}

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(error.status || 500).json({ message: error.message || 'Unexpected server error.' });
});

app.listen(PORT, () => {
  console.log(`\n  BugReport AI API  →  http://localhost:${PORT}`);
  console.log(`  Demo application →  http://localhost:${PORT}/demo`);
  console.log(`  AI analysis      →  ${process.env.AI_PROVIDER === 'openai' && process.env.AI_API_KEY ? 'OpenAI' : 'Local rules (no key required)'}\n`);
});
