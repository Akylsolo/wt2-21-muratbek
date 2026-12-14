# AI Usage Declaration

- **Tools used:** AI coding assistant (ChatGPT)
- **Parts assisted:**
  - Structuring the Node.js HTTP server (`server.js`), `Map`-based routing dispatcher, and request/response helpers (`lib/http-utils.js`).
  - Drafting the pure Variant 21 booking cost calculator (`lib/calculator.js`), server-side validator (`lib/validate.js`), async JSON file queue (`lib/storage.js`), and responsive HTML/CSS templates (`public/index.html`, `public/style.css`, `lib/views.js`).
  - Writing unit test cases in `tests/calculator.test.js` and drafting `README.md`.
- **What I verified and changed myself:**
  - Verified the Variant 21 pricing rules (`09:00–18:00` peak ×1.2 multiplier, 1-hour minimum booking, guest/member/resident discounts, projector fee) against hand-calculated examples.
  - Checked all routes, HTTP status codes (`200`, `204`, `400`, `404`, `405`, `413`), and edge cases by running `node --test` and testing the running HTTP server.
  - Confirmed personal student details (`Muratbek Akyl`, `SE 2523`) in page footers, `/about`, and the seed record in `data/history.json`.
