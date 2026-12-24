# Tech Debt
## Split large static files safely
- `data.js` about 2.46 MB and `index.html` about 452 KB as of Dec 24, 2026.
- Lazy-load city/data payloads and split page modules without changing behavior.
- Small PRs only: inventory globals, extract one module at a time, keep regression tests green, measure load time before/after.
- No blind framework rewrite during launch fixes.
