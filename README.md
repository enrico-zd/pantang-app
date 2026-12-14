# Pantangan

Aplikasi pengembangan diri yang mengukur apa yang berhasil kamu **tahan**, bukan apa yang kamu lakukan.
Setiap pantangan yang dijaga mengalirkan air ke kebun hidroponik virtual: tanaman tumbuh, dipanen, dan kebun meluas.
Melanggar membuat daun menguning, tapi akarnya tidak pernah mati.

Stack: **Expo (React Native)** + **Supabase** (Postgres, Auth OTP email, Storage, Edge Functions, Cron).

## Struktur

```
src/
  app/                 layar (expo-router): login, onboarding, kebun, checkin, koleksi, pantangan
  components/          Garden (visual kebun SVG + animasi), PantanganForm, komponen UI
  lib/                 klien Supabase, API, notifikasi lokal, sesi, tanggal
supabase/
  migrations/          skema database, RLS, bucket "proofs"
  functions/
    _shared/engine.ts  mesin kebun (dipakai bersama oleh aplikasi dan Edge Functions)
    submit-checkin/    simpan check-in, hitung energi, perbarui kebun
    lock-days/         kunci hari kemarin + hari tanpa check-in (dipanggil Cron tiap jam)
    harvest/           panen dan tanam tanaman berikutnya
  cron.sql             jadwal Cron (dijalankan manual sekali)
tests/                 unit test mesin kebun (Vitest)
```

## Aturan kebun (ringkas)

| Konsep | Aturan |
| --- | --- |
| Energi harian | pantangan dipatuhi / pantangan aktif hari itu (0..1) |
| Warna hari | hijau = 1, kuning = 0,5 sampai < 1, merah = < 0,5 atau tidak check-in |
| Kesehatan daun (0..5) | hijau +1, kuning tetap, merah −1 |
| AB Mix | +1 setiap 7 hari hijau, maksimal 2; mengubah hari merah jadi tidak mengurangi kesehatan |
| Pertumbuhan | total energi sejak tanaman ditanam; tidak pernah berkurang |
| Panen | selada/pakcoy 30 poin, stroberi 66 poin; butuh kesehatan ≥ 3 |
| Batas edit | check-in kemarin bisa diubah sampai pukul 12.00 waktu lokal |

Kesehatan dan pertumbuhan selalu dihitung ulang dari seluruh riwayat (`foldDays`), jadi check-in yang diubah tetap konsisten.

## Setup

### 1. Aplikasi

```bash
npm install
cp .env.example .env   # isi URL dan publishable key dari Supabase
```

### 2. Supabase

```bash
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push                      # menjalankan migrasi
npx supabase secrets set CRON_SECRET=<string-acak-panjang>
npx supabase functions deploy submit-checkin
npx supabase functions deploy harvest
npx supabase functions deploy lock-days --no-verify-jwt
```

Lalu di Dashboard Supabase:

1. **Authentication > Email Templates > Magic Link**: ganti isinya supaya mengirim kode, misalnya
   `<p>Kode masuk Pantangan: <strong>{{ .Token }}</strong></p>`.
2. **SQL Editor**: buka `supabase/cron.sql`, ganti `<PROJECT_REF>` dan `<CRON_SECRET>`, lalu jalankan sekali.

Catatan: SMTP bawaan Supabase hanya mengizinkan sedikit email per jam. Untuk uji coba dengan banyak orang,
pasang SMTP sendiri di **Authentication > SMTP Settings**.

### 3. Jalankan

```bash
npx expo start
```

Pindai QR code dengan aplikasi **Expo Go** di HP. Notifikasi lokal dan pemilih foto berjalan di Expo Go.

## Perintah

```bash
npm test                  # unit test mesin kebun
npm run typecheck         # type-check aplikasi
npm run check:functions   # type-check Edge Functions dengan Deno
```

## Belum dikerjakan

- Animasi Rive (saat ini visual SVG + Reanimated sebagai placeholder)
- Tema ternak dan kolam ikan
- Check-in offline
- Notifikasi dari server (Expo Push)
