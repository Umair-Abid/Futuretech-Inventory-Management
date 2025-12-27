# FutureTech Inventory Management

A modern, responsive inventory + POS web app with:
- **Auth**: Login, Signup, Forgot/Reset Password (secure token flow)
- **Dashboard**: KPIs + charts (sales, inventory, low-stock)
- **Products**: CRUD + image URL only
- **Warehouses (2)**: Warehouse 1 & Warehouse 2 stock tracking
- **Inventory operations**: Stock In, Stock Out, Stock Transfer
- **POS**: Billing / checkout, creates sales records and reduces stock by warehouse
- **Low inventory** + **Out of stock** pages
- **Reports**: date-range sales + inventory movement
- **User Profile**
- **User Management**: Admin approves members + assigns feature permissions

Tech:
- Frontend: **Next.js (App Router)** + **TypeScript** + **Tailwind CSS** + **shadcn/ui** + **next-themes**
- Backend: **Node.js** + **Express** + **TypeScript** + **MongoDB (Mongoose)**
- Security: JWT auth, bcrypt hashing, HTTP headers (helmet), rate limiting, input validation (zod)

---

## Folder structure

- `apps/api` — Express API (port 4000)
- `apps/web` — Next.js app (port 3000)

---

## Setup

### 1) Install dependencies

```bash
npm install
```

### 2) Environment variables

#### API
```bash
cp apps/api/.env.example apps/api/.env
```

Edit `apps/api/.env`:

- `MONGODB_URI` = Mongo connection string
- `JWT_SECRET` = random long secret
- `APP_URL` = web URL (default http://localhost:3000)
- `SMTP_*` optional (email sending). If not set, reset links are logged to console in dev.

#### Web
```bash
cp apps/web/.env.example apps/web/.env
```

Edit:
- `NEXT_PUBLIC_API_URL` = `http://localhost:4000`

### 3) Run dev

```bash
npm run dev
```

- Web: http://localhost:3000
- API: http://localhost:4000/health

---

## First admin user

On first run, the API will auto-create an admin user if `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` are present in `apps/api/.env`.

Example:
```
SEED_ADMIN_EMAIL=admin@futuretech.com
SEED_ADMIN_PASSWORD=Admin12345!
```

---

## Notes

- **Images**: Database stores only `imageUrl` (string).
- **Warehouses**: hard-coded as `WH1` and `WH2` (you can rename in UI).
- **Permissions**: stored as a list like `["dashboard","products","pos","reports","users"]`.
- **Approval**: new signups are created as `pending` until approved by admin.

---

## Production

Build:
```bash
npm run build
```

Start API:
```bash
npm --workspace apps/api run start
```

Deploy Web (Next.js) separately (Vercel etc.) and point `NEXT_PUBLIC_API_URL` to the deployed API.

