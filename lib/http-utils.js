export const MAX_BODY_BYTES = 10 * 1024; // 10 KB

export class PayloadTooLargeError extends Error {
  constructor(message = 'Request body exceeds 10 KB limit') {
    super(message);
    this.name = 'PayloadTooLargeError';
  }
}

/**
 * Sends an HTML response with UTF-8 Content-Type.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {string} html
 * @param {Record<string, string>} [extraHeaders]
 */
export function sendHtml(res, statusCode, html, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/html; charset=utf-8',
    ...extraHeaders,
  });
  res.end(html);
}

/**
 * Sends a JSON response with UTF-8 Content-Type.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {unknown} data
 * @param {Record<string, string>} [extraHeaders]
 */
export function sendJson(res, statusCode, data, extraHeaders = {}) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  res.end(JSON.stringify(data, null, 2));
}

/**
 * Sends a CSS stylesheet response.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {string} css
 */
export function sendCss(res, statusCode, css) {
  res.writeHead(statusCode, {
    'Content-Type': 'text/css; charset=utf-8',
  });
  res.end(css);
}

/**
 * Sends a downloadable CSV response.
 * @param {import('node:http').ServerResponse} res
 * @param {number} statusCode
 * @param {string} csv
 * @param {string} [filename]
 */
export function sendCsv(res, statusCode, csv, filename = 'history.csv') {
  res.writeHead(statusCode, {
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
  });
  res.end(csv);
}

/**
 * Sends an empty 204 No Content response.
 * @param {import('node:http').ServerResponse} res
 */
export function sendNoContent(res) {
  res.writeHead(204);
  res.end();
}

/**
 * Reads a streamed request body chunk-by-chunk while enforcing the byte limit.
 * Rejects immediately with PayloadTooLargeError if the body exceeds maxBytes.
 *
 * @param {import('node:http').IncomingMessage} req
 * @param {number} [maxBytes]
 * @returns {Promise<string>}
 */
export function readBody(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;

    req.on('data', (chunk) => {
      if (settled) return;
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        settled = true;
        req.pause();
        reject(new PayloadTooLargeError());
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      if (settled) return;
      settled = true;
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

/**
 * Parses URL search parameters into a plain key-value object.
 * @param {URL} url
 * @returns {Record<string, string>}
 */
export function parseQuery(url) {
  return Object.fromEntries(url.searchParams.entries());
}

/**
 * Escapes HTML special characters to safely interpolate values into HTML templates.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
