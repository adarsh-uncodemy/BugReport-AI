import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, '../data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

async function ensureStore() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DB_FILE);
  } catch {
    await fs.writeFile(DB_FILE, JSON.stringify({ reports: [], runs: [] }, null, 2));
  }
}

export async function readStore() {
  await ensureStore();
  try {
    const raw = await fs.readFile(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      runs: Array.isArray(parsed.runs) ? parsed.runs : []
    };
  } catch (error) {
    console.error('Unable to read data store:', error.message);
    return { reports: [], runs: [] };
  }
}

export async function writeStore(data) {
  await ensureStore();
  const temporaryFile = `${DB_FILE}.tmp`;
  await fs.writeFile(temporaryFile, JSON.stringify(data, null, 2));
  await fs.rename(temporaryFile, DB_FILE);
}

export async function updateStore(updater) {
  const data = await readStore();
  const result = await updater(data);
  await writeStore(data);
  return result;
}
