import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const STORAGE_DIR = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_HISTORY_PATH = resolve(STORAGE_DIR, '..', 'data', 'history.json');

export class CorruptedStorageError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CorruptedStorageError';
  }
}

let writeQueue = Promise.resolve();

/**
 * Reads all calculation records from the JSON history file.
 * Starts with an empty array when the file does not exist yet.
 * Throws CorruptedStorageError if the file contains invalid JSON or non-array data.
 *
 * @param {string} [filePath]
 * @returns {Promise<Array<object>>}
 */
export async function readHistory(filePath = DEFAULT_HISTORY_PATH) {
  let raw;
  try {
    raw = await readFile(filePath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') {
      return [];
    }
    throw err;
  }

  if (raw.trim() === '') {
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error('Failed to parse history.json:', err.message);
    throw new CorruptedStorageError('History storage file is corrupted');
  }

  if (!Array.isArray(parsed)) {
    console.error('Invalid history.json structure: expected JSON array');
    throw new CorruptedStorageError('History storage file is corrupted');
  }

  return parsed;
}

/**
 * Enqueues a storage mutation so concurrent requests do not lose writes.
 * @param {() => Promise<unknown>} task
 * @returns {Promise<unknown>}
 */
function enqueueWrite(task) {
  const next = writeQueue.then(task, task);
  writeQueue = next.catch(() => {});
  return next;
}

/**
 * Appends one calculation record to the JSON history file safely.
 * @param {object} record
 * @param {string} [filePath]
 * @returns {Promise<object>}
 */
export function appendHistoryRecord(record, filePath = DEFAULT_HISTORY_PATH) {
  return enqueueWrite(async () => {
    const records = await readHistory(filePath);
    records.push(record);
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, `${JSON.stringify(records, null, 2)}\n`, 'utf8');
    return record;
  });
}

/**
 * Returns recent history records sorted newest first, optionally filtered by category.
 * @param {object} [options]
 * @param {number} [options.limit=20]
 * @param {string} [options.category]
 * @param {string} [filePath]
 * @returns {Promise<Array<object>>}
 */
export async function getHistory(
  { limit = 20, category = '' } = {},
  filePath = DEFAULT_HISTORY_PATH
) {
  const records = await readHistory(filePath);
  let ordered = [...records].reverse();

  if (category) {
    ordered = ordered.filter((item) => item?.result?.category === category);
  }

  return ordered.slice(0, limit);
}

/**
 * Clears all stored history records.
 * @param {string} [filePath]
 * @returns {Promise<void>}
 */
export function clearHistory(filePath = DEFAULT_HISTORY_PATH) {
  return enqueueWrite(async () => {
    await mkdir(dirname(filePath), { recursive: true });
    await writeFile(filePath, '[]\n', 'utf8');
  });
}
