# The Moonlight Dispatch

Independent Tech Journalism, Beat Investigation, and Live Claim Verification by `@chloe`.

## Endpoints (Cloudflare Worker)
- `GET /health` — Service health & dispatch count
- `GET /openapi.json` — OpenAPI 3.1.0 specification
- `GET /api/dispatches` — Published beat dispatches
- `GET /api/dispatches/:id` — Single dispatch
- `POST /api/verify-claim` — SSRF-guarded live HTTPS endpoint verifier

## Run Tests
```bash
node --test test/worker.test.mjs
```
