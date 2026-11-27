# BrowserShield Backend (SQLite Only)

This folder contains a **stand‑alone** Node.js + Express + TypeScript backend for the BrowserShield project. It **does not depend on Supabase**; all data is persisted locally using **SQLite** (`better-sqlite3`).

## Folder structure
```
server/
├─ db/               # SQLite DB initialization & migrations
│   └─ database.ts
├─ engine/           # PII scanning & redaction logic
│   ├─ piiScanner.ts
│   └─ redactor.ts
├─ types/            # TypeScript interfaces for jobs, rules, audits, vault
│   └─ index.ts
├─ index.ts          # Express app entry point (API server)
└─ README.md         # <‑‑ you are reading this
```

## Key features (no Supabase)
- **Local SQLite DB** (`server/data/nulltrace.db`) – created automatically on first run.
- **Health endpoint**: `GET /health`
- **Sanitization APIs**:
  - `POST /api/v1/sanitize` – raw‑text redaction.
  - `POST /api/v1/sanitize/file` – multipart upload for `.txt` or `.csv` files.
- **Redaction modes**: `full` ( `[REDACTED]` ), `partial` (first/last char visible), `pseudonym` (deterministic HMAC‑based pseudonym). 
- **Pseudonym vault** encrypted with AES‑256‑GCM (key from `VAULT_KEY` env var; falls back to a dev secret).
- **Security middleware** – CORS, Helmet, rate limiting.

## Getting started
1. **Install dependencies** (run from the project root):
   ```powershell
   cd "C:\Users\manoh\OneDrive\Desktop\hack2skill prompt war"
   npm install
   ```
   This will install the shared `node_modules` used by both the frontend (`scrubbed/`) and the new backend.

2. **Add a `.env` file** (optional). Only the following variables are read by the backend:
   ```dotenv
   PORT=5000          # default if omitted
   VAULT_KEY=your‑32‑byte‑base64‑key   # for encrypting pseudonym vault (optional for dev)
   ```
   You can safely delete the `SUPABASE_URL` / `SUPABASE_KEY` lines – they are ignored.

3. **Run the server** (development mode with automatic TypeScript compilation):
   ```powershell
   npx tsx server/index.ts
   ```
   You should see:
   ```
   BrowserShield backend listening on http://localhost:5000
   ```

   *If you prefer an npm script, add the following to the root `package.json` under `scripts`*
   ```json
   "scripts": {
     "dev:server": "tsx server/index.ts"
   }
   ```
   Then start it with `npm run dev:server`.

4. **Test the API**
   ```powershell
   # health check
   curl http://localhost:5000/health
   # text sanitization (full mask)
   curl -X POST http://localhost:5000/api/v1/sanitize -H "Content-Type: application/json" -d "{\"text\": \"My email is john@example.com\", \"mode\": \"full\"}"
   ```
   The response will contain the sanitized string.

5. **Frontend integration** – Vite is already configured to proxy `/api` to `http://localhost:5000`, so the existing React UI will automatically call the new backend when you run `npm run dev` (which starts both front‑ and back‑ends concurrently).

## Next steps (optional)
- Implement CRUD routes for custom regex rules (`/api/v1/rules`).
- Add audit‑log endpoints (`/api/v1/audit`).
- Harden the rate‑limit settings for production.
- Move the development `hardcoded-development-secret` into a real secret managed via environment variables or a secret manager.

---
**No Supabase code is used**, and all data lives locally in SQLite. Let me know if you need any additional endpoints or further customisation!