# Deployment Guide

Complete production deployment guide for the **Feni Government Polytechnic Institute Student Management System** (`frontend/` Next.js App Router + `backend/` Express.js REST API + MongoDB Atlas).

---

## 1. Architecture Overview

| Layer | Technology | Recommended Hosting |
| --- | --- | --- |
| **Frontend** | Next.js 16 (App Router, Tailwind CSS v4) | Vercel, Netlify, or self-hosted Node.js + PM2 |
| **Backend** | Express.js 5 (Node.js ES Modules) | Render, Railway, Fly.io, or Linux VPS + PM2 + Nginx |
| **Database** | MongoDB Atlas (Stable API v1, `strict: true`) | MongoDB Atlas (M0+ / M10+ dedicated for production) |
| **File Storage** | Configurable adapter (`local` or cloud) | Persistent disk (VPS/Render Disk) or S3 / R2 / Cloudinary |

> **Cookie & Domain Recommendation:** For seamless HTTP-only cookie authentication (including Next.js `proxy.js` route guards), host the frontend and backend under the same parent domain (e.g., `sms.fenipoly.edu.bd` and `api.fenipoly.edu.bd`). If they are on completely separate domains (e.g., `*.vercel.app` and `*.onrender.com`), set `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` on the backend.

---

## 2. Environment Variables

### Backend (`backend/.env` or host environment dashboard)

| Variable | Required | Example / Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | Yes | `production` | Enables production mode, `trust proxy`, and disables stack traces in API errors |
| `PORT` | Yes | `5000` | Port Express listens on (hosts like Render/Railway inject this automatically) |
| `MONGODB_URI` | Yes | `mongodb+srv://...` | MongoDB Atlas connection string (never commit real credentials) |
| `MONGODB_DB_NAME` | Optional | `feni_polytechnic_sms` | Overrides database name if omitted from `MONGODB_URI` |
| `CLIENT_URL` | Yes | `https://sms.example.com` | Exact allowed CORS origin (no trailing slash) |
| `JWT_SECRET` | Yes | *(64-byte random hex)* | Strong secret for signing JWTs (`node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | Optional | `1d` | JWT & cookie lifetime (supports `s`, `m`, `h`, `d`) |
| `COOKIE_NAME` | Optional | `fpi_auth_token` | HTTP-only cookie name (must match frontend `COOKIE_NAME`) |
| `COOKIE_SECURE` | Yes | `true` | Requires HTTPS (`true` in production; auto-enabled when `NODE_ENV=production`) |
| `COOKIE_SAME_SITE` | Optional | `lax` (or `none`) | Use `none` **only** when frontend and backend are on different domains over HTTPS |
| `BCRYPT_SALT_ROUNDS` | Optional | `12` | bcrypt password hashing cost factor |
| `ADMIN_NAME` | Seed only | `System Administrator` | Initial admin display name for `npm run seed:admin` |
| `ADMIN_EMAIL` | Seed only | `admin@fenipoly.edu.bd` | Initial admin email for `npm run seed:admin` |
| `ADMIN_PASSWORD` | Seed only | *(strong password)* | Initial admin password for `npm run seed:admin` (remove or rotate after seeding) |
| `STORAGE_PROVIDER` | Optional | `local` | File storage adapter (`local` by default; extendable to `s3` / `cloudinary`) |
| `LOCAL_UPLOAD_DIR` | Optional | `uploads` | Directory relative to `backend/` (or absolute path like `/var/data/uploads`) for notice attachments & study materials |
| `MAX_MATERIAL_SIZE_MB` | Optional | `10` | Max upload size in MB for teacher study materials |

### Frontend (`frontend/.env.local` or host environment dashboard)

| Variable | Required | Example | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | Yes | `https://api.example.com/api` | Public base URL of the Express REST API (including `/api`, no trailing slash) |
| `COOKIE_NAME` | Optional | `fpi_auth_token` | Must match backend `COOKIE_NAME` so `src/proxy.js` protects dashboard routes |

---

## 3. MongoDB Atlas Setup

1. Create a MongoDB Atlas cluster (M0 for testing, M10+ with automated backups for production).
2. Under **Database Access**, create a dedicated database user with **readWrite** access to `feni_polytechnic_sms` only (do not use your Atlas admin login).
3. Under **Network Access**, allow your backend host's outbound IP addresses (or `0.0.0.0/0` only if your PaaS uses dynamic outbound IPs — always combine with a strong random password).
4. Copy the Node.js driver connection string (`mongodb+srv://...`) into `MONGODB_URI`.
5. Initialize strict `$jsonSchema` validation rules and all unique/performance indexes **once** from a machine with Atlas access:

   ```bash
   cd backend
   npm ci --omit=dev
   npm run db:init
   ```

6. Seed the initial admin account (requires `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`):

   ```bash
   npm run seed:admin
   ```

7. *(Optional)* Seed starter departments, semesters, and subjects:

   ```bash
   npm run seed:academic
   ```

> **Note:** The backend uses MongoDB **Stable API v1 (`strict: true`)**. All aggregation queries avoid deprecated/restricted commands such as `distinct()` and use `$group` pipelines instead.

---

## 4. Express.js Backend Deployment

### Option A: Render / Railway / Fly.io
- **Root directory:** `backend`
- **Build command:** `npm ci --omit=dev && npm run build`
- **Start command:** `npm run start`
- **Health check path:** `/api/health` (and verify `/api/health/db` post-deploy)
- Set all environment variables from Section 2 in the host dashboard.
- Attach a **Persistent Disk** (e.g., mounted at `/var/data/uploads`) if using `STORAGE_PROVIDER=local`, and set `LOCAL_UPLOAD_DIR=/var/data/uploads`.

### Option B: Linux VPS (PM2 + Nginx)
```bash
git clone <your-repo-url> fpi-zone
cd fpi-zone/backend
npm ci --omit=dev
cp .env.example .env   # Fill in real production values
npm run build
pm2 start src/server.js --name fpi-api
pm2 save
```

Recommended Nginx reverse proxy snippet:
```nginx
server {
    server_name api.fenipoly.edu.bd;
    client_max_body_size 16M;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Enable HTTPS with Certbot (`certbot --nginx -d api.fenipoly.edu.bd`).

---

## 5. Next.js Frontend Deployment

### Option A: Vercel (Recommended)
1. Import the repository into Vercel.
2. Set **Root Directory** to `frontend`.
3. **Build Command:** `npm run build`
4. **Output Directory:** `.next` (auto-detected)
5. Add environment variables:
   - `NEXT_PUBLIC_API_URL=https://api.fenipoly.edu.bd/api`
   - `COOKIE_NAME=fpi_auth_token`
6. Deploy and update `CLIENT_URL` on the backend to match the deployed Vercel URL (no trailing slash).

### Option B: Self-hosted Node.js (PM2 + Nginx)
```bash
cd fpi-zone/frontend
npm ci
# Create .env.local with NEXT_PUBLIC_API_URL pointing to your production API
npm run build
pm2 start npm --name fpi-web -- run start
pm2 save
```

Note that `NEXT_PUBLIC_API_URL` is **inlined at build time** — always run `npm run build` again if you change it.

---

## 6. File Storage Configuration

Uploaded files are organized under a single configurable root (`LOCAL_UPLOAD_DIR`):
- Notice attachments (PDF/images, max 5 MB): `<LOCAL_UPLOAD_DIR>/notices/` — served via authenticated `GET /api/notices/attachments/:filename`
- Study materials (PDF/DOCX/PPTX/images, max `MAX_MATERIAL_SIZE_MB`, default 10 MB): `<LOCAL_UPLOAD_DIR>/materials/` — served via authenticated `GET /api/materials/:folder/:filename`

**Development / VPS with Persistent Disk:**
- Keep `STORAGE_PROVIDER=local` and point `LOCAL_UPLOAD_DIR` to a persistent, backed-up directory outside the ephemeral container filesystem.
- Ensure `backend/uploads/` remains excluded from Git (already configured in `.gitignore`).

**Cloud Storage in Production (S3 / Cloudflare R2 / Cloudinary):**
- `backend/src/services/storageService.js` provides a clean adapter interface (`save`, `resolveForDownload`, `remove`).
- When moving to stateless multi-instance hosting, implement an S3-compatible or Cloudinary adapter in `storageService.js` and select it via `STORAGE_PROVIDER=s3` or `STORAGE_PROVIDER=cloudinary`.
- Update `noticeController.js` to route notice attachments through the same adapter if running multiple stateless backend replicas.

---

## 7. Build Scripts Reference

From the project root (`/`):

| Script | Purpose |
| --- | --- |
| `npm run install:all` | Install root, backend, and frontend dependencies |
| `npm run install:prod` | Clean production installs (`ci`) for backend and frontend |
| `npm run dev` | Run backend (watch) and frontend (dev) concurrently |
| `npm run build` | Validate backend entry syntax and build Next.js production bundle |
| `npm run build:backend` | Validate backend `server.js` and `app.js` syntax |
| `npm run build:frontend` | Build Next.js production bundle (`frontend/.next`) |
| `npm run start` | Start backend and frontend production servers concurrently |
| `npm run start:backend` | Start Express backend (`node src/server.js`) |
| `npm run start:frontend` | Start Next.js frontend (`next start --port 3000`) |
| `npm run db:init` | Initialize MongoDB collections, validators, and indexes |
| `npm run seed:admin` | Create initial admin user from env vars |
| `npm run seed:academic` | Seed starter departments, semesters, and subjects |

---

## 8. Post-Deployment Smoke Test Checklist

1. `GET https://<api-domain>/api/health` returns `200 { success: true }`.
2. `GET https://<api-domain>/api/health/db` returns `200 { success: true }` with Atlas latency.
3. Visit `https://<web-domain>/` — Institute branding and API status badge show online.
4. Unauthenticated access to `/admin/dashboard`, `/teacher/dashboard`, `/student/dashboard` redirects to `/login`.
5. Admin, Teacher, and Student logins redirect to their respective dashboards with HTTP-only `Secure` cookies.
6. Cross-role API access returns `403`.
7. File upload & download works for both Notices and Study Materials across origins.
8. Logout clears the HTTP-only cookie and returns `401` on `/api/auth/me`.
9. Verify MongoDB Atlas automated backups and log monitoring are enabled.
10. Change/rotate the seeded `ADMIN_PASSWORD` after first login and remove plaintext password from deployment env vars.
