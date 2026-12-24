# LetsNavi App Site

Production static web app for LetsNavi city discovery: concierge, explore, plan, community/stories, saved places, wallet/tickets surfaces, and account flows.

## Tests
```bash
node --test tests/*.test.cjs
```
CI runs the same command on pushes and pull requests to `main`.

## Notes
- Static HTML/CSS/JavaScript with same-origin API calls.
- Keep auth/session changes covered by handler tests before merge.
- `data.js` and `index.html` are large; split/lazy-load in small tested PRs, not a blind rewrite.
- Never commit secrets, tokens, private keys, customer data, or internal staff material.
- Consumer copy: features and calls to action, no investor metrics pitch.
- LetsNavi only. QISCT/QISCP and NAVAURIC access does not grant LetsNavi access.
