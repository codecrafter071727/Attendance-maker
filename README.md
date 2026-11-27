# FaceScan Attendance Maker

Offline-first Android face attendance for classrooms. Teachers enroll students on-device, take a group photo (or live scan), and get attendance marked automatically. Recognition runs entirely on the phone; an optional cloud backend syncs snapshots for an admin dashboard and Excel exports.

## What’s included

| Path | Role |
|------|------|
| [`app/`](./app) | Expo / React Native Android app — camera, SCRFD + AdaFace ONNX, local SQLite |
| [`backend/`](./backend) | Next.js sync API + admin dashboard on Neon Postgres |

**Teacher flow:** Create class → Add students → Enroll faces → Scan attendance → Review → Confirm  
**Optional cloud:** App syncs a snapshot → Admin signs in → View analytics / export `.xls`

## Architecture

```text
┌─────────────────────────────┐         Bearer token          ┌──────────────────────────┐
│  Android app (on-device)     │  ──── POST /api/sync ─────►  │  Next.js backend         │
│  Camera · ONNX · SQLite     │                               │  Neon Postgres           │
│  Source of truth locally    │                               │  Admin UI · /api/health  │
└─────────────────────────────┘                               └──────────────────────────┘
```

- Face detection / recognition never leave the device.
- Sync is upsert-by-device; repeats are idempotent.
- Schema tables are created automatically on the first authenticated sync.

---

## Backend setup

**Requirements:** Node 20+, a [Neon](https://neon.tech) Postgres database.

```bash
cd backend
cp .env.example .env.local
npm install
npm run dev
```

### Environment (`backend/.env.local`)

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Neon connection string (`sslmode=require`) |
| `SYNC_API_TOKEN` | Yes | Long random secret; same value as the app token |
| `ADMIN_EMAIL` | Production | Admin login email |
| `ADMIN_PASSWORD` | Production | Admin login password (rotates DB hash when changed) |

### Useful endpoints

| Method | Path | Auth |
|--------|------|------|
| `GET` | `/api/health` | None |
| `POST` | `/api/sync` | `Authorization: Bearer <SYNC_API_TOKEN>` |
| `POST` | `/api/admin/login` | Body: email + password |
| `GET` | `/api/admin/export/attendance` | Admin session cookie |
| `GET` | `/api/admin/export/students` | Admin session cookie |

Admin UI: `/login` → dashboard at `/`

### Deploy

```bash
cd backend
npm run build
npm start
```

Or deploy the `backend/` folder to Vercel / any Node host. Set the same env vars on the host. After deploy, point the mobile app at the public URL.

**Live production:** [https://attendance-maker-backend.vercel.app](https://attendance-maker-backend.vercel.app)  
Admin login: `/login` · Health: [`/api/health`](https://attendance-maker-backend.vercel.app/api/health)

---

## Mobile app setup

**Requirements:** Node 20+, Android SDK, Java, Python 3 + `onnx` (for one-time model prep).

```bash
cd app
cp .env.example .env.local
npm install

# Download + prepare ONNX weights (not in git — too large for GitHub)
npm run download-models
pip install onnx
npm run prepare-models

# Native Android project
npx expo prebuild --clean --platform android
npm run setup-android
npx expo run:android
```

### Environment (`app/.env.local`)

| Variable | Description |
|----------|-------------|
| `EXPO_PUBLIC_SYNC_API_URL` | Deployed backend URL, no trailing slash |
| `EXPO_PUBLIC_SYNC_API_TOKEN` | Same secret as `SYNC_API_TOKEN` |

Sync runs on launch and about once a minute while the app is active. Without these vars, the app stays fully offline.

### Models

Weights live in `app/assets/models/` after download (gitignored):

| File | Purpose | Approx. size |
|------|---------|--------------|
| `scrfd_10g_kps.onnx` | Face detection | ~17 MB |
| `adaface_ir101.onnx` | Face recognition | ~170 MB |

See [`app/assets/models/README.md`](./app/assets/models/README.md) for sources and prep details.

---

## Project layout

```text
.
├── app/                 # Expo Android client
│   ├── app/             # Screens (classes, enroll, scan, review)
│   ├── lib/             # SQLite, ML client, cloud sync
│   ├── modules/face-ml/ # Native ONNX Runtime module
│   └── scripts/         # download-models, prepare-models, setup-android
├── backend/             # Next.js sync + admin
│   ├── app/api/         # health, sync, admin routes
│   └── lib/             # Neon schema, admin auth, exports
├── prd.md               # Product requirements
└── cmds.md              # Handy local build commands
```

## Security notes

- Never commit `.env.local` files.
- Use a strong `SYNC_API_TOKEN` and rotate `ADMIN_PASSWORD` before public deploy.
- The login page does not display default credentials.
- Treat `EXPO_PUBLIC_SYNC_API_TOKEN` as sensitive if you ship a public APK.

## License

Private project repository — all rights reserved unless otherwise stated.
