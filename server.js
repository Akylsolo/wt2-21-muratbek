import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { calculateBookingCost } from './lib/calculator.js';
import {
  PayloadTooLargeError,
  parseQuery,
  readBody,
  sendCsv,
  sendCss,
  sendHtml,
  sendJson,
  sendNoContent,
} from './lib/http-utils.js';
import {
  CorruptedStorageError,
  appendHistoryRecord,
  clearHistory,
  getHistory,
} from './lib/storage.js';
import { validateBookingInput, validateHistoryLimit } from './lib/validate.js';
import {
  renderAboutPage,
  renderErrorPage,
  renderFormErrorPage,
  renderResultPage,
} from './lib/views.js';

const PROJECT_DIR = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(PROJECT_DIR, 'public');
const PORT = Number(process.env.PORT) || 3000;

/**
 * Converts history records into RFC 4180 CSV text.
 * @param {Array<object>} records
 * @returns {string}
 */
function historyToCsv(records) {
  const headers = [
    'id',
    'createdAt',
    'hourlyRate',
    'startTime',
    'endTime',
    'memberType',
    'equipment',
    'hours',
    'peakHours',
    'discountAmount',
    'equipmentFee',
    'total',
    'category',
  ];

  const rows = records.map((item) => [
    item.id,
    item.createdAt,
    item.input?.hourlyRate,
    item.input?.startTime,
    item.input?.endTime,
    item.input?.memberType,
    item.input?.equipment,
    item.result?.hours,
    item.result?.peakHours,
    item.result?.discountAmount,
    item.result?.equipmentFee,
    item.result?.total,
    item.result?.category,
  ]);

  const escapeCsvCell = (val) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  return [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\n') + '\n';
}

async function handleHome(_req, res) {
  const html = await readFile(resolve(PUBLIC_DIR, 'index.html'), 'utf8');
  sendHtml(res, 200, html);
}

async function handleStyles(_req, res) {
  const css = await readFile(resolve(PUBLIC_DIR, 'style.css'), 'utf8');
  sendCss(res, 200, css);
}

async function handleFormCalculate(req, res) {
  const bodyText = await readBody(req);
  const rawInput = Object.fromEntries(new URLSearchParams(bodyText).entries());
  const validation = validateBookingInput(rawInput);

  if (!validation.ok) {
    sendHtml(res, 400, renderFormErrorPage(rawInput, validation.errors));
    return;
  }

  const result = calculateBookingCost(validation.values);
  const record = {
    id: randomUUID(),
    input: validation.values,
    result,
    createdAt: new Date().toISOString(),
  };

  await appendHistoryRecord(record);
  const recentHistory = await getHistory({ limit: 10 });
  sendHtml(res, 200, renderResultPage(record, recentHistory));
}

async function handleApiCalculate(_req, res, url) {
  const rawInput = parseQuery(url);
  const validation = validateBookingInput(rawInput);

  if (!validation.ok) {
    sendJson(res, 400, {
      error: 'ValidationError',
      details: validation.errors,
    });
    return;
  }

  const result = calculateBookingCost(validation.values);
  const calculatedAt = new Date().toISOString();
  const record = {
    id: randomUUID(),
    input: validation.values,
    result,
    createdAt: calculatedAt,
  };

  await appendHistoryRecord(record);
  sendJson(res, 200, {
    input: validation.values,
    result,
    calculatedAt,
  });
}

async function handleApiHistory(_req, res, url) {
  const rawLimit = url.searchParams.get('limit');
  const limitCheck = validateHistoryLimit(rawLimit);

  if (!limitCheck.ok) {
    sendJson(res, 400, {
      error: 'ValidationError',
      details: { limit: limitCheck.error },
    });
    return;
  }

  const category = (url.searchParams.get('category') || '').trim();
  const records = await getHistory({ limit: limitCheck.limit, category });
  sendJson(res, 200, records);
}

async function handleApiDeleteHistory(_req, res) {
  await clearHistory();
  sendNoContent(res);
}

async function handleApiHistoryCsv(_req, res) {
  const records = await getHistory({ limit: 100 });
  sendCsv(res, 200, historyToCsv(records), 'history.csv');
}

async function handleAbout(_req, res) {
  sendHtml(res, 200, renderAboutPage());
}

/**
 * Route table mapping "METHOD /path" to request handlers.
 */
const routes = new Map([
  ['GET /', handleHome],
  ['GET /style.css', handleStyles],
  ['POST /calculate', handleFormCalculate],
  ['GET /about', handleAbout],
  ['GET /api/calculate', handleApiCalculate],
  ['GET /api/history', handleApiHistory],
  ['DELETE /api/history', handleApiDeleteHistory],
  ['GET /api/history.csv', handleApiHistoryCsv],
]);

/**
 * Returns all allowed HTTP methods registered for a given pathname.
 * @param {string} pathname
 * @returns {string[]}
 */
function getAllowedMethods(pathname) {
  const allowed = [];
  for (const key of routes.keys()) {
    const [method, path] = key.split(' ');
    if (path === pathname) {
      allowed.push(method);
    }
  }
  return allowed;
}

/**
 * Sends a format-appropriate error response (JSON for /api/* paths, HTML otherwise).
 * @param {import('node:http').ServerResponse} res
 * @param {string} pathname
 * @param {number} statusCode
 * @param {string} errorName
 * @param {string} message
 * @param {Record<string, string>} [extraHeaders]
 */
function sendRouteError(res, pathname, statusCode, errorName, message, extraHeaders = {}) {
  if (pathname.startsWith('/api/')) {
    sendJson(res, statusCode, { error: errorName, message }, extraHeaders);
    return;
  }
  sendHtml(res, statusCode, renderErrorPage(statusCode, errorName, message), extraHeaders);
}

/**
 * Central HTTP request dispatcher with per-request finish logging.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
export async function requestHandler(req, res) {
  const startedAt = process.hrtime.bigint();
  const url = new URL(req.url || '/', 'http://localhost');
  const pathname = url.pathname;

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    console.log(
      `${new Date().toISOString()} ${req.method} ${pathname} ${res.statusCode} ${durationMs.toFixed(1)}ms`
    );
  });

  try {
    const routeKey = `${req.method} ${pathname}`;
    const handler = routes.get(routeKey);

    if (handler) {
      await handler(req, res, url);
      return;
    }

    const allowedMethods = getAllowedMethods(pathname);
    if (allowedMethods.length > 0) {
      sendRouteError(
        res,
        pathname,
        405,
        'Method Not Allowed',
        `Method ${req.method} is not allowed on ${pathname}.`,
        { Allow: allowedMethods.join(', ') }
      );
      return;
    }

    sendRouteError(res, pathname, 404, 'Not Found', `Route ${pathname} was not found.`);
  } catch (err) {
    if (err instanceof PayloadTooLargeError) {
      sendRouteError(
        res,
        pathname,
        413,
        'Payload Too Large',
        'Request body exceeds the 10 KB limit.'
      );
      return;
    }

    if (err instanceof CorruptedStorageError) {
      sendRouteError(
        res,
        pathname,
        500,
        'Internal Server Error',
        'Storage error occurred. Please contact the administrator.'
      );
      return;
    }

    console.error('Unhandled request error:', err);
    if (!res.headersSent) {
      sendRouteError(
        res,
        pathname,
        500,
        'Internal Server Error',
        'An unexpected server error occurred.'
      );
    }
  }
}

export function createServer() {
  return http.createServer(requestHandler);
}

const isMainModule =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMainModule) {
  const server = createServer();
  server.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}
