# CampusFix Server

Production-grade REST API for **CampusFix**, a college complaint management system built with Node.js, Express, MongoDB/Mongoose, Zod, Multer, and Cloudinary.

## Quick Start

```bash
cd campusfix-server
cp .env.example .env
# Fill in MONGO_URI, JWT_SECRET (>=32 chars), CLIENT_URL, and CLOUDINARY_* values
npm install
npm run seed:admin   # Creates initial admin account from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev          # Starts development server with auto-reload
```

### Available Scripts
- `npm start` — Run production server (`node src/server.js`)
- `npm run dev` — Run development server (`node --watch src/server.js`)
- `npm test` — Run Jest + Supertest suite against an in-memory MongoDB instance
- `npm run seed:admin` — Seed the admin account from `ADMIN_EMAIL` / `ADMIN_PASSWORD`
- `npm run seed:dev` — Seed dev admin + sample staff accounts (blocked when `NODE_ENV=production`)

---

## Database Deployment Notes (MongoDB Atlas)

1. **Least-Privilege Database User**
   - In Atlas **Database Access**, create a dedicated user (e.g., `campusfix_app`) with **Built-in Role: `readWrite`** scoped strictly to the `campusfix` database (`readWrite@campusfix`).
   - Do **not** grant `atlasAdmin`, `readWriteAnyDatabase`, or Project Owner permissions to the runtime connection string.

2. **Network / IP Access List**
   - In Atlas **Network Access**, allowlist only your **Render service's static outbound IP addresses** (found under Render Service -> **Connect / Outbound IPs**).
   - Avoid `0.0.0.0/0` in production; if temporary testing requires it, remove it immediately after configuring Render outbound IPs.

3. **TLS Connection String**
   - Always use the `mongodb+srv://` URI (which enforces TLS/SSL by default) with `retryWrites=true&w=majority`.
   - Never disable certificate validation (`tlsAllowInvalidCertificates` must remain unset/false).

4. **Automated Backups**
   - Enable **Cloud Backup** (continuous or scheduled snapshots) on your Atlas cluster tier and verify point-in-time / snapshot restore procedures before go-live.

5. **Rotating `JWT_SECRET`**
   - Generate a new 32+ byte secret (`openssl rand -hex 32`).
   - Update `JWT_SECRET` in Render's Environment Variables and trigger a redeploy. (With single-key signing, existing tokens are invalidated immediately upon rotation—schedule during a maintenance window, or support a dual-key verification array during the 24-hour `JWT_EXPIRES_IN` grace window before removing the old secret.)

---

## Render Deployment Steps

1. Create a new **Web Service** on Render pointing to the `campusfix-server` root directory.
2. Configure commands:
   - **Build Command:** `npm ci`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
3. Add all required **Environment Variables** from `.env.example`:
   - `NODE_ENV=production`
   - `PORT=10000` (Render injects `PORT` automatically)
   - `MONGO_URI`
   - `JWT_SECRET` (32+ random characters)
   - `JWT_EXPIRES_IN=1d`
   - `CLIENT_URL` (your deployed frontend origin, e.g. `https://campusfix.example.com`)
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
4. Run `npm run seed:admin` once via Render Shell (or locally against Atlas with `ADMIN_EMAIL` and `ADMIN_PASSWORD` set) to provision the initial admin user.

---

## OWASP Top 10 (2021) Security Checklist

| OWASP Category | Implemented Controls |
| --- | --- |
| **A01:2021 Broken Access Control** | `authenticate` + `authorize(...roles)` middleware; IDOR/BOLA checks returning `404` on unowned complaints/notifications; staff restricted to assigned tickets; `role` stripped/rejected on public registration; strict CORS allow-list (`CLIENT_URL`, no `*`). |
| **A02:2021 Cryptographic Failures** | `bcrypt` cost 12 password hashing; `JWT_SECRET` enforced >=32 chars at startup; JWT algorithm pinned to `HS256`; HTTPS enforced in production via `x-forwarded-proto`; Atlas TLS connection string; `password`, `lockUntil`, `failedLoginAttempts` excluded via `select: false` and `toJSON` transforms. |
| **A03:2021 Injection** | Zod `.strict()` schema validation on `body`, `query`, and `params` rejecting unknown fields; `ObjectId` validation before DB queries; `express-mongo-sanitize` stripping `$`/`.` operators; regex escaping on search; `xss` sanitization on user text fields; 10 KB JSON body limit. |
| **A04:2021 Insecure Design** | Strict state machine (`Pending -> In Progress -> Resolved`) enforced via atomic `findOneAndUpdate` preconditions; single-submission atomic feedback guard; Cloudinary rollback cleanup if complaint DB write fails. |
| **A05:2021 Security Misconfiguration** | Startup fail-fast Zod env validation (`src/config/env.js`); `helmet()` headers; `x-powered-by` disabled; `hpp()` parameter pollution guard; `autoIndex` disabled in production; sanitized central error handler hiding stack traces. |
| **A06:2021 Vulnerable & Outdated Components** | Current LTS Node/Express 4/Multer 2 dependencies verified with `npm audit`. |
| **A07:2021 Identification & Authentication Failures** | Password complexity policy (8+ chars, letter + number); generic `"Invalid credentials"` error preventing user enumeration; 5-attempt / 15-minute account lockout (`423 Locked`); DB `isActive` re-check in `authenticate` middleware; strict auth rate limiter (`10 req / 15 min`). |
| **A08:2021 Software & Data Integrity Failures** | Allow-listed fields on all creates/updates (no raw `req.body` spread); Multer memory upload with `file-type` magic-byte verification (JPEG/PNG/WEBP only, 5 MB max) and randomized Cloudinary UUID filenames. |
| **A09:2021 Security Logging & Monitoring Failures** | `morgan` HTTP logging + `pino` structured app logger with secret/password/token redaction; audit logs for admin actions (`ADMIN_ASSIGN_COMPLAINT`, `ADMIN_CREATE_STAFF`, `COMPLAINT_STATUS_UPDATE`) and lockouts; `statusHistory` trail on complaints. |
| **A10:2021 Server-Side Request Forgery (SSRF)** | No user-supplied URLs fetched by the server; media uploads go exclusively through `multer` memory buffer -> Cloudinary SDK. |
