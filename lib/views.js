import { escapeHtml } from './http-utils.js';

const FOOTER_TEXT = 'Muratbek Akyl · Group SE 2523 · Variant 21: Coworking and Meeting Rooms';

const CATEGORY_DESCRIPTIONS = {
  'off-peak': 'Off-Peak (0% peak hours, standard ×1.0 rate)',
  mixed: 'Mixed Peak (partial 09:00–18:00 ×1.2 surcharge)',
  peak: 'Peak (100% within 09:00–18:00, ×1.2 surcharge)',
};

/**
 * Wraps body content with the shared header and academic footer.
 * @param {string} title
 * @param {string} bodyHtml
 * @returns {string}
 */
function renderLayout(title, bodyHtml) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <div>
        <h1 class="brand-title">Coworking &amp; Meeting Rooms</h1>
        <p class="brand-subtitle">Variant 21 · Booking Cost Calculator</p>
      </div>
      <nav class="nav-links" aria-label="Main navigation">
        <a href="/">Calculator</a>
        <a href="/about">About</a>
        <a href="/api/history">History JSON</a>
        <a href="/api/history.csv">Export CSV</a>
      </nav>
    </div>
  </header>

  <main class="container">
    ${bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container">${escapeHtml(FOOTER_TEXT)}</div>
  </footer>
</body>
</html>`;
}

/**
 * Renders the 400 validation error page with all error messages and preserved form values.
 * @param {Record<string, unknown>} rawInput
 * @param {Record<string, string>} errors
 * @returns {string}
 */
export function renderFormErrorPage(rawInput, errors) {
  const hourlyRate = escapeHtml(rawInput.hourlyRate ?? '');
  const startTime = escapeHtml(rawInput.startTime ?? '');
  const endTime = escapeHtml(rawInput.endTime ?? '');
  const memberType = String(rawInput.memberType ?? '');
  const equipment = String(rawInput.equipment ?? '');

  const errorItems = Object.entries(errors)
    .map(([field, msg]) => `<li><strong>${escapeHtml(field)}:</strong> ${escapeHtml(msg)}</li>`)
    .join('');

  const fieldError = (name) =>
    errors[name] ? `<span class="field-error">${escapeHtml(errors[name])}</span>` : '';

  const selected = (current, target) => (current === target ? ' selected' : '');

  const body = `
    <section class="card">
      <div class="error-summary" role="alert">
        <h3>Please fix the validation errors below:</h3>
        <ul>${errorItems}</ul>
      </div>

      <h2>Calculate Room Booking Cost</h2>
      <form method="POST" action="/calculate" class="form-grid">
        <div class="form-group">
          <label for="hourlyRate">Hourly Rate (KZT)</label>
          <input
            id="hourlyRate"
            name="hourlyRate"
            type="number"
            min="100"
            max="1000000"
            step="0.01"
            value="${hourlyRate}"
            required
          >
          ${fieldError('hourlyRate')}
        </div>

        <div class="form-group">
          <label for="memberType">Member Type</label>
          <select id="memberType" name="memberType" required>
            <option value=""${selected(memberType, '')}>-- Select member type --</option>
            <option value="guest"${selected(memberType, 'guest')}>Guest (0% discount)</option>
            <option value="member"${selected(memberType, 'member')}>Member (-20% discount)</option>
            <option value="resident"${selected(memberType, 'resident')}>Resident (-40% discount)</option>
          </select>
          ${fieldError('memberType')}
        </div>

        <div class="form-group">
          <label for="startTime">Start Time</label>
          <input
            id="startTime"
            name="startTime"
            type="time"
            value="${startTime}"
            required
          >
          ${fieldError('startTime')}
        </div>

        <div class="form-group">
          <label for="endTime">End Time</label>
          <input
            id="endTime"
            name="endTime"
            type="time"
            value="${endTime}"
            required
          >
          ${fieldError('endTime')}
        </div>

        <div class="form-group form-group-full">
          <label for="equipment">Equipment</label>
          <select id="equipment" name="equipment" required>
            <option value=""${selected(equipment, '')}>-- Select equipment --</option>
            <option value="none"${selected(equipment, 'none')}>None (+0 KZT)</option>
            <option value="projector"${selected(equipment, 'projector')}>Projector (+1,000 KZT)</option>
          </select>
          ${fieldError('equipment')}
        </div>

        <div class="form-group-full actions-row">
          <button type="submit" class="btn btn-primary">Calculate Cost</button>
          <a href="/" class="btn btn-secondary">Reset Form</a>
        </div>
      </form>
    </section>
  `;

  return renderLayout('Validation Error — Booking Calculator', body);
}

/**
 * Renders the calculation result page along with the last 10 stored calculations.
 * @param {object} record
 * @param {Array<object>} recentHistory
 * @returns {string}
 */
export function renderResultPage(record, recentHistory) {
  const { input, result } = record;
  const badgeClass = `badge-${escapeHtml(result.category)}`;
  const categoryDescription = CATEGORY_DESCRIPTIONS[result.category] || result.categoryLabel;

  const historyRows = recentHistory.length
    ? recentHistory
        .map((item) => {
          const i = item.input;
          const r = item.result;
          return `
            <tr>
              <td>${escapeHtml(i.startTime)}–${escapeHtml(i.endTime)}</td>
              <td>${escapeHtml(r.hours)} h (${escapeHtml(r.peakHours)} h peak)</td>
              <td>${escapeHtml(i.hourlyRate)} KZT</td>
              <td>${escapeHtml(i.memberType)} (-${escapeHtml(r.discountAmount)} KZT)</td>
              <td>${escapeHtml(i.equipment)}</td>
              <td><span class="badge badge-${escapeHtml(r.category)}">${escapeHtml(r.categoryLabel)}</span></td>
              <td><strong>${escapeHtml(r.total)} KZT</strong></td>
            </tr>
          `;
        })
        .join('')
    : '<tr><td colspan="7">No saved calculations yet.</td></tr>';

  const body = `
    <section class="card">
      <h2>Booking Cost Result</h2>
      <p>
        Category:
        <span class="badge ${badgeClass}">${escapeHtml(categoryDescription)}</span>
      </p>

      <div class="summary-grid">
        <div class="stat-box">
          <span class="stat-label">Total Hours</span>
          <span class="stat-value">${escapeHtml(result.hours)} h</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Peak Hours (09:00–18:00)</span>
          <span class="stat-value">${escapeHtml(result.peakHours)} h</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Member Discount</span>
          <span class="stat-value">-${escapeHtml(result.discountAmount)} KZT (${escapeHtml(Math.round(result.discountRate * 100))}%)</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Equipment Fee</span>
          <span class="stat-value">+${escapeHtml(result.equipmentFee)} KZT</span>
        </div>
        <div class="stat-box">
          <span class="stat-label">Total Booking Cost</span>
          <span class="stat-value">${escapeHtml(result.total)} KZT</span>
        </div>
      </div>

      <h3>Submitted Inputs &amp; Breakdown</h3>
      <div class="table-wrap">
        <table>
          <tbody>
            <tr><th>Hourly Rate</th><td>${escapeHtml(input.hourlyRate)} KZT</td></tr>
            <tr><th>Time Window</th><td>${escapeHtml(input.startTime)} – ${escapeHtml(input.endTime)}</td></tr>
            <tr><th>Member Type</th><td>${escapeHtml(input.memberType)}</td></tr>
            <tr><th>Equipment</th><td>${escapeHtml(input.equipment)}</td></tr>
            <tr><th>Base Room Cost</th><td>${escapeHtml(result.baseRoomCost)} KZT</td></tr>
            <tr><th>Peak Surcharge (+20%)</th><td>+${escapeHtml(result.peakSurcharge)} KZT</td></tr>
          </tbody>
        </table>
      </div>

      <div class="actions-row">
        <a href="/" class="btn btn-primary">Calculate again</a>
        <a href="#recent-history" class="btn btn-secondary">Last 10 calculations</a>
      </div>
    </section>

    <section class="card" id="recent-history">
      <h2>Last 10 Calculations</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Window</th>
              <th>Duration</th>
              <th>Rate</th>
              <th>Member / Discount</th>
              <th>Equipment</th>
              <th>Category</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${historyRows}
          </tbody>
        </table>
      </div>
    </section>
  `;

  return renderLayout('Calculation Result — Variant 21', body);
}

/**
 * Renders the GET /about page with student and variant details.
 * @returns {string}
 */
export function renderAboutPage() {
  const body = `
    <section class="card">
      <h2>About This Application</h2>
      <div class="table-wrap">
        <table>
          <tbody>
            <tr><th>Student Name</th><td>Muratbek Akyl</td></tr>
            <tr><th>Group / Student ID</th><td>SE 2523</td></tr>
            <tr><th>Course</th><td>Web Technologies 2 (Back End) — WT (B) 1208</td></tr>
            <tr><th>Assignment</th><td>Assignment 1: Server-Side Programming Fundamentals with Node.js</td></tr>
            <tr><th>Variant Number</th><td>21</td></tr>
            <tr><th>Domain</th><td>Coworking and Meeting Rooms</td></tr>
          </tbody>
        </table>
      </div>
      <div class="actions-row">
        <a href="/" class="btn btn-primary">Back to Calculator</a>
      </div>
    </section>
  `;

  return renderLayout('About — Variant 21', body);
}

/**
 * Renders a generic HTML error page (404, 405, 413, 500) without stack traces.
 * @param {number} statusCode
 * @param {string} title
 * @param {string} message
 * @returns {string}
 */
export function renderErrorPage(statusCode, title, message) {
  const body = `
    <section class="card">
      <h2>${escapeHtml(statusCode)} — ${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
      <div class="actions-row">
        <a href="/" class="btn btn-primary">Return to Calculator</a>
      </div>
    </section>
  `;

  return renderLayout(`${statusCode} ${title}`, body);
}
