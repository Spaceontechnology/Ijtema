# Ijtema India (All India Ijtema Information Portal)

Production-ready MERN stack portal providing a centralized, accessible public directory and custom React admin panel for upcoming, ongoing, and completed Ijtema gatherings across India.

## Architecture

Monorepo managed with npm workspaces:

- `packages/shared` (`@ijtema/shared`): TypeScript DTOs, Zod validation schemas, Indian States & UTs registry (36 entries), RBAC permissions, and IST (`Asia/Kolkata`) automatic event lifecycle & countdown engine.
- `apps/server` (`@ijtema/server`): Express.js + TypeScript + Mongoose REST API (`/api/v1`), JWT + rotating HTTP-only refresh tokens + CSRF double-submit protection, Helmet, rate limiting, Multer/Cloudinary uploads, Nodemailer, Pino logging, Swagger/OpenAPI (`/api/docs`), XML sitemap (`/sitemap.xml`), and robots.txt.
- `apps/website` (`@ijtema/website`): Public-facing React + Vite + Tailwind CSS portal with SSR entry (`server.mjs` + `entry-server.tsx`), dynamic SEO meta & JSON-LD `Event` schema, i18next (`en`, `hi`, `gu`, `ur` with RTL layout), PWA (`manifest.webmanifest`, `sw.js`, `offline.html`), and mobile-first sticky bottom navigation.
- `apps/admin` (`@ijtema/admin`): Custom React Admin Dashboard with collapsible sidebar, 10-step Ijtema creation wizard, geography hierarchy CRUD, Programme manager, Announcements, Media Library, CMS Pages, Homepage Builder, Menus, FAQs, Contact Enquiries, RBAC Users & Roles, Activity Logs, and Website Settings.

## Quick Start (Development)

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
   If MongoDB is not running locally, set `USE_IN_MEMORY_DB=true` (or leave `MONGODB_URI` unreachable in non-production, which automatically starts an in-memory MongoDB engine and seeds demonstration data).

2. Install dependencies:
   ```bash
   npm install
   ```

3. Seed database / create initial Super Admin (when using a persistent MongoDB instance):
   ```bash
   npm run seed
   npm run create-admin -- admin@ijtemaindia.org YourStrongPassword123 "Portal Super Admin"
   ```

4. Start all three apps concurrently:
   ```bash
   npm run dev
   ```
   - Public Website: `http://localhost:5173`
   - Admin Dashboard: `http://localhost:5174`
   - REST API & Swagger Docs: `http://localhost:5000/api/docs`

## Testing & Verification

- Unit & API integration tests:
  ```bash
  npm test
  ```
- Production build (shared, server, website client+SSR, admin):
  ```bash
  npm run build
  ```
- Playwright end-to-end tests (with servers running):
  ```bash
  npm run test:e2e
  ```

## Production Deployment & MongoDB Backup

1. Build and start via Docker Compose:
   ```bash
   docker compose up -d --build
   ```
2. Run initial Super Admin setup inside the server container:
   ```bash
   docker compose exec server node apps/server/dist/scripts/createAdmin.js admin@yourdomain.org StrongPass!
   ```
3. Scheduled MongoDB backup example:
   ```bash
   mongodump --uri="$MONGODB_URI" --archive=/backups/ijtema_$(date +%F).gz --gzip
   ```
