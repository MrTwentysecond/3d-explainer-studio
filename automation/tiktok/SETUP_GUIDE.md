# Panduan Setup Automasi Upload TikTok Harian (24/7 Cloud Dual-Mode)

Sistem ini mendukung **2 jalur resmi** agar video 3D Explainer Anda ter-upload otomatis setiap hari jam **18:00 WIB** meskipun laptop mati—tanpa bot scraping dan tanpa risiko kena CAPTCHA.

---

## Struktur Folder Antrean di Google Drive

Folder antrean sudah dibuat di Google Drive Anda:
```text
TikTok-3D-Explainer-Queue/
├── 01-Pending/     # Taruh episode siap tayang di sini (MP4 + JPG + SRT + metadata.json)
└── 02-Posted/      # Otomatis dipindah ke sini setelah berhasil diupload agar tidak dobel
```

---

## Opsi A (Paling Cepat — Tanpa Audit TikTok App): Google Drive + Make.com / n8n

### Menggunakan **Make.com** (Gratis 1.000 ops/bulan, ~5 menit setup)
1. Daftar di [make.com](https://www.make.com/) → buat **New Scenario**.
2. Tambah modul **Schedule**: `Every day at 18:00` (Timezone `Asia/Jakarta`).
3. Modul 1 — **Google Drive → Search Files/Folders**:
   - Folder: `TikTok-3D-Explainer-Queue/01-Pending`
   - Filter: `Name ends with .mp4`, Limit: `1`
4. Modul 2 — **Google Drive → Download a File** (unduh MP4 dari hasil Modul 1).
5. Modul 3 — **HTTP → Make a request** *(catatan: Make.com sudah menghapus modul native upload video TikTok; modul `TikTok` bawaan hanya untuk Ads dan `HasData` hanya untuk scraping)*.
   - **Cara termudah (pakai [Upload-Post.com](https://upload-post.com) / Blotato):**
     - Method: `POST` | URL: `https://api.upload-post.com/api/upload`
     - Header: `Authorization: Apikey <API_KEY_ANDA>`
     - Body type: `Multipart/form-data` → isi `video` (mapping `Data` dari Modul 2), `title` (caption), `user` (nama profil Upload-Post), `platform[]` = `tiktok`.
   - **Atau** pakai jalur **Opsi B (GitHub Actions + Official TikTok API v2)** yang 100% gratis tanpa pihak ketiga.
6. Modul 4 — **Google Drive → Move a File/Folder**:
   - Pindahkan `File ID` (dari Modul 1) ke folder `02-Posted` (`16jau7SBUzgB4qGWWROGjVxK689yRRVfd`) agar besok otomatis lanjut ke episode berikutnya!

### Menggunakan **n8n** (Cloud atau Self-Hosted)
1. Buka n8n → **Import from File** → pilih [`n8n-workflow-template.json`](./n8n-workflow-template.json).
2. Ganti `REPLACE_WITH_PENDING_FOLDER_ID` dan `REPLACE_WITH_POSTED_FOLDER_ID` dengan ID folder Google Drive yang tercetak saat setup.
3. Hubungkan kredensial Google Drive + TikTok (atau konektor Upload-Post/Postiz), lalu aktifkan toggle **Active**.

---

## Opsi B (100% Gratis & Resmi): GitHub Actions + Official TikTok Content Posting API v2

1. **Daftar TikTok Developer App:**
   - Buka [developers.tiktok.com](https://developers.tiktok.com/) → Create App → aktifkan produk **Content Posting API** & **Login Kit**.
   - Pilih scope `user.info.basic` + `video.upload` *(langsung bisa kirim ke TikTok Drafts/Inbox tanpa menunggu audit Direct Post!)* atau tambah `video.publish` untuk Direct Post otomatis ke feed.
2. **Ambil `TIKTOK_REFRESH_TOKEN` sekali saja:**
   ```bash
   TIKTOK_CLIENT_KEY=xxx TIKTOK_REDIRECT_URI=https://yourdomain.com/callback \
     node automation/tiktok/oauth_helper.mjs url
   # Setelah klik izin dan dapat ?code=...
   TIKTOK_CLIENT_KEY=xxx TIKTOK_CLIENT_SECRET=yyy TIKTOK_REDIRECT_URI=https://yourdomain.com/callback \
     node automation/tiktok/oauth_helper.mjs exchange <CODE>
   ```
3. **Push repo studio ke GitHub (private repo)** lalu tambahkan **GitHub Repository Secrets** (*Settings → Secrets and variables → Actions*):
   - `TIKTOK_CLIENT_KEY`
   - `TIKTOK_CLIENT_SECRET`
   - `TIKTOK_REFRESH_TOKEN`
   - *(Opsional Mode Dual/Webhook)* `AUTOMATION_WEBHOOK_URL` (URL Webhook Make.com / n8n)
   - *(Opsional)* `AUTOMATION_WEBHOOK_SECRET`
4. Workflow [`.github/workflows/daily-tiktok-upload.yml`](../../.github/workflows/daily-tiktok-upload.yml) akan berjalan otomatis **setiap hari jam 18:00 WIB (`11:00 UTC`)**, mengambil 1 episode `pending` dari `queue.json`, mengupload ke TikTok/Webhook, lalu menandai `status: "published"` dan mencatat riwayat ke `history.json`.

---

## Cara Menambah Episode Baru ke Antrean Harian

Setiap kali selesai merender episode baru (misal `airbag-30ms`), cukup jalankan:
```bash
node automation/tiktok/enqueue_episode.mjs \
  --slug airbag-30ms \
  --title "Apa yang Terjadi dalam 30 Milidetik Saat Airbag Meledak?" \
  --video out/airbag-30ms/airbag-30ms-720p-30fps.mp4 \
  --thumbnail out/airbag-30ms/airbag-30ms-thumbnail.jpg \
  --srt out/airbag-30ms/airbag-30ms-captions.srt \
  --caption "Di dalam setir mobilmu ada pemicu kecil yang bekerja 10x lebih cepat dari kedipan mata." \
  --hashtags "#sains,#otomotif,#airbag,#animasi3d,#edukasi"
```
Lalu uji dulu tanpa mengupload dengan:
```bash
node automation/tiktok/daily_publish.mjs --dry-run --force-next
```
