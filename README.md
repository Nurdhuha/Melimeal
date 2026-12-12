# Melimeal — Platform Terapi Gizi Medis Diabetes Berbasis Bukti

Melimeal adalah aplikasi web rekomendasi diet dan pemantauan gizi klinis untuk pasien diabetes melitus di Indonesia, dibangun ulang dengan arsitektur **Next.js (TypeScript + Tailwind CSS)** dan **FastAPI (Python)** serta mesin nutrisi ilmiah yang mengacu pada pedoman **PERKENI 2021/2024**, **Kemenkes RI (DBMP & TKPI)**, dan **WHO Asia-Pacific**.

> **Penafian Medis:** Platform ini merupakan sistem pendukung keputusan gizi dan edukasi pasien. Hasil perhitungan tidak menggantikan diagnosis, terapi farmakologis, maupun konsultasi langsung dengan dokter spesialis penyakit dalam/endokrinologi dan ahli gizi terdaftar (*Registered Dietitian* / S.Gz.).

## Arsitektur Sistem

- **`api/` (FastAPI + SQLAlchemy 2.0 + Alembic + SciPy)**
  - Autentikasi Argon2 + JWT berbasis HTTP-only cookie.
  - Terintegrasi dengan **Neon Serverless PostgreSQL** (membaca `.env` & `.env.local`, memakai `DATABASE_URL` pooled dengan `prepare_threshold=None` saat runtime dan `DATABASE_URL_UNPOOLED` untuk migrasi Alembic), serta mendukung SQLite lokal & Supabase PostgreSQL.
  - Mesin antropometri konsisten (IMT WHO Asia-Pacific, Lingkar Pinggang, BBI Broca dengan pengecualian tinggi badan PERKENI, Adjusted Body Weight).
  - Kalkulator energi PERKENI 2021/2024 + pembanding Mifflin-St Jeor beserta jejak audit matematis lengkap.
  - Aturan klinis komorbiditas & obat (*Hipertensi/DASH*, *Dislipidemia/Kardiovaskular*, *Gangguan Ginjal/CKD*, *Insulin/Sulfonilurea*).
  - Optimizer menu harian (`scipy.optimize.milp`) berbasis Indeks Glikemik (GI), Beban Glikemik (GL), dan sistem penukar DBMP 8 golongan.
- **`web/` (Next.js App Router + TypeScript + Tailwind CSS)**
  - Desain antarmuka *Clinical Editorial* (mode terang & gelap) dengan tipografi tabular untuk presisi metrik klinis.
  - Proxy runtime same-origin (`/api/v1/[...path]`) agar cookie autentikasi bekerja aman di Vercel.
  - Wizard pengkajian klinis 4 tahap, dashboard audit metabolik, studio menu harian & penukar makanan 1-klik, pencatatan glukosa/berat badan longitudinal, dan asisten konsultasi gizi berbasis konteks pasien.

## Menjalankan Secara Lokal

### 1. Backend (`api/`)

```powershell
python -m venv api\.venv
.\api\.venv\Scripts\pip.exe install -r api\requirements-dev.txt
copy .env.example .env
cd api
..\api\.venv\Scripts\alembic.exe upgrade head
..\api\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```

### 2. Frontend (`web/`)

```powershell
cd web
npm install
npm run dev -- --port 3000
```

## Deployment Produksi: All-on-Vercel (Vercel Services + Neon)

Konfigurasi root [vercel.json](vercel.json) memakai **Vercel Services** (`web/` Next.js + `api/` FastAPI di region `sin1`) dalam satu proyek Vercel:

1. **Database Neon PostgreSQL:**
   - Proyek sudah tertaut melalui [neon.ts](neon.ts) dan `.neon` ke Neon (`production` branch), dan variabel koneksi tersimpan di `.env.local` (jangan pernah commit `.env.local`).
   - Untuk menarik ulang variabel dari Neon kapan saja: `neon env pull`.
2. **Deploy via Vercel CLI (dari root repo):**
   - Login sekali: `vercel login`
   - Tautkan proyek: `vercel link`
   - Set environment variables (`APP_ENV=production`, `COOKIE_SECURE=true`, `JWT_SECRET_KEY`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `OPENBLAS_NUM_THREADS=1`, `OMP_NUM_THREADS=1`).
   - Deploy ke preview (`vercel deploy`) atau production (`vercel deploy --prod`).
   - *(Opsional)* Jika ingin memisahkan backend Docker ke Render/Railway, konfigurasi tetap tersedia pada [render.yaml](render.yaml) dan [api/Dockerfile](api/Dockerfile).

## Pengujian

```powershell
# Backend unit & integration tests
.\api\.venv\Scripts\python.exe -m pytest api/tests -v
.\api\.venv\Scripts\python.exe -m ruff check api/app api/tests

# Frontend typecheck, lint, tests & build
cd web
npx tsc --noEmit
npm run lint
npm run test
npm run build
```
