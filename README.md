# Coworking and Meeting Rooms — Booking Cost Calculator

**Course:** Web Technologies 2 (Back End) — WT (B) 1208  
**Assignment:** Assignment 1 (Server-Side Programming Fundamentals with Node.js)  
**Student:** Muratbek Akyl  
**Group:** SE 2523  
**Variant:** 21 — Coworking and Meeting Rooms  

## Overview

This Node.js web service (built exclusively with Node.js built-in modules and zero runtime dependencies) calculates meeting room booking costs, validates inputs on both client and server, classifies bookings into `off-peak`, `mixed`, or `peak` categories, and persists calculation history in `data/history.json`.

### Pricing Formula (Variant 21)

- **Peak hours (`09:00–18:00`):** ×1.2 multiplier applied to hours falling within `09:00–18:00`.
- **Minimum booking duration:** 1 hour (60 minutes).
- **Member discounts (applied to room cost):**
  - `guest`: 0%
  - `member`: −20%
  - `resident`: −40%
- **Equipment:**
  - `none`: +0 KZT
  - `projector`: +1,000 KZT

## Project Structure

```text
wt2-21-muratbek/
├── server.js               # HTTP server, Map route table, request logging
├── lib/
│   ├── calculator.js       # Pure booking cost calculation function (no I/O)
│   ├── validate.js         # Server-side input and query validation
│   ├── storage.js          # Async fs/promises persistence with promise queue
│   ├── http-utils.js       # Stream body reader (10 KB limit), response helpers
│   └── views.js            # HTML templates with shared header/footer
├── public/
│   ├── index.html          # Booking cost form page
│   └── style.css           # Responsive styles (mobile >= 360px & desktop)
├── tests/
│   └── calculator.test.js  # Unit tests using node:test and node:assert
├── data/
│   └── history.json        # Calculation history (includes initial seed record)
├── .env.example
├── .gitignore
├── AI_USAGE.md
├── package.json
└── README.md
```

## Installation and Running

Requires **Node.js 24 LTS** (or newer). No external npm packages are needed.

```bash
npm install
npm test
npm start
```

For development with automatic reload on file changes:

```bash
npm run dev
```

The server listens on `http://localhost:3000` by default.

## Environment Variables

Copy `.env.example` to `.env` if you want to override defaults:

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | TCP port used by `http.createServer` |

## Endpoints

| Method | Path | Input | Success Response | Error Responses |
| --- | --- | --- | --- | --- |
| `GET` | `/` | — | `200 text/html` — Booking form | `405` on wrong method |
| `GET` | `/style.css` | — | `200 text/css` — Stylesheet | `405` on wrong method |
| `POST` | `/calculate` | Form body (`application/x-www-form-urlencoded`) | `200 text/html` — Result, category badge, last 10 records | `400` HTML with errors & preserved values; `413` if body > 10 KB |
| `GET` | `/api/calculate` | Query string (`hourlyRate`, `startTime`, `endTime`, `memberType`, `equipment`) | `200 application/json` — `{ input, result, calculatedAt }` | `400` JSON `ValidationError` |
| `GET` | `/api/history` | Optional `?limit=1..100` (default `20`), optional `?category=` | `200 application/json` — Array sorted newest first | `400` JSON for invalid `limit` |
| `DELETE` | `/api/history` | — | `204` empty body | `405` on wrong method |
| `GET` | `/api/history.csv` | — | `200 text/csv` (`history.csv` attachment) | `405` on wrong method |
| `GET` | `/about` | — | `200 text/html` — Student, group, variant, domain | `405` on wrong method |

Example API request:

```bash
curl "http://localhost:3000/api/calculate?hourlyRate=5000&startTime=08:00&endTime=11:00&memberType=member&equipment=projector"
```

## Decisions

The project uses ES modules (`"type": "module"`) consistently across all source and test files so built-in Node.js modules such as `node:http`, `node:fs/promises`, `node:crypto`, and `node:test` work cleanly without transpilation. Request routing uses a `Map` keyed by `"METHOD /path"` instead of a long `if/else` chain, which centralizes `404 Not Found` and `405 Method Not Allowed` (with the `Allow` header) handling in one place. All business logic in `lib/calculator.js` is isolated as a pure function operating on exact minute counts and rounding only final output values, preventing floating-point drift across fractional hours. File persistence in `lib/storage.js` relies strictly on `fs/promises` serialized through an in-memory promise queue so concurrent requests cannot overwrite or corrupt `data/history.json`.

## Screenshots

Add screenshots before final LMS submission:
- Form page (`GET /`)
- Result page (`POST /calculate`)
- Validation error page (`400` on `POST /calculate`)
- Postman / curl output for `GET /api/calculate`
