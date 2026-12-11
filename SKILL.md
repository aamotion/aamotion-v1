---
name: aamotion
description: Produser interaktif & engine 3D vertikal 9:16 (1080x1920, 30fps) milik aamotion untuk membuat animasi pendek bergaya Ricks Clips / Jadi Gini Ya dengan MC wajib berbaju putih + jaket almamater biru muda, kamera Medium-Wide anti-sempit, subtitle putih murni per kata (outline hitam, tanpa kotak/warna), skrip VO siap copas ber-hook TikTok (30 detik, 1 menit, 2 menit, 3 menit), dan Zero-Bug 3D QA Gate otomatis. Gunakan setiap kali user menyebut "aamotion" atau meminta video animasi pendek 3D vertikal, skrip VO animasi, atau revisi shot.
---

# aamotion Pro — Studio Animasi Pendek 3D Vertikal (9:16)

Pemilik & Standar Resmi: **aamotion**
Format: `1080x1920`, `30fps`, H.264 High CRF 17, Audio `-14 LUFS` AAC 192k.

---

## Aturan Wajib (Non-Negotiable)

1. **Karakter Utama Wajib (`mc_almamater`)**: Baju dalam putih (`#ffffff`), jaket almamater biru muda terbuka (`#7ec8f2`, trim `#53a8dc`), celana gelap (`#2b3545`). **Hadir di 100% shot** sebagai narator/host.
2. **Subtitle Putih Murni Per Kata (Zero Box, Zero Highlight Warna)**:
   - Kata muncul **satu per satu** sinkron tepat dengan voiceover (pop-in halus `0.14s`, layout baris stabil tanpa lompat, 4–6 kata per chunk, maks 2 baris).
   - Warna teks **PUTIH MURNI (`#FFFFFF`)** + **outline HITAM tegas (`#000000`)** + drop shadow tipis.
   - **DILARANG** memakai kotak/pill kuning atau mewarnai kata tertentu dengan warna kuning/warna lain.
3. **Kamera Medium-Wide Anti-Sempit**:
   - Jarak default kamera: `z = +8.5m` s.d. `+12.5m`, `fov = 42°–46°`, `creep = 0` (agar FOV tidak menyempit di video 2–3 menit).
   - Wajib isi `spanW` dan `focus` pada setiap shot agar `autoPullbackZ()` otomatis menjauhkan kamera jika aktor/prop mendekati pinggir layar 9:16.
4. **Zero-Bug 3D Spatial & Visibility**:
   - Setiap shot wajib punya `THREE.Group()` terpisah (`main.js` otomatis mengisolasi visibilitas per shot -> nol prop bocor).
   - Lantai wajib pakai `makePlatform()` (sub-deck `< 5.70`, top slab `5.70..6.00`, `DECK = 6.0`) -> nol Z-fighting.
   - Papan teks wajib pakai `makeBoardTex()` -> otomatis wrap & tidak terbalik (anti-mirror).
   - Jarak antar aktor/prop `collidable` minimal **`1.8m`** -> nol tumpang tindih / clipping.
   - Ekspresi `FACE` valid: `neutral`, `stern`, `grin`, `laugh`, `whistle`, `nervous`, `shock`, `relief`, `relief_open`, `dazed`, `pained`, `smile`, `smile_closed`, `lick`, `snore`, `stubborn`, `squint`.
5. **Pacing TikTok Retention**:
   - **0–3 detik pertama**: Ultra-Hook langsung ke konflik/fakta paling mencengangkan (dilarang basa-basi "Halo guys").
   - **Pattern Interrupt setiap 3–4 detik**: Ganti sudut kamera, reaksi FX (`?`, `!`, `idea`, `sweat`, `anger`, `sparkle`, `heart`), atau transisi shot.
   - **Micro Re-Hook setiap 8–12 detik**: Kalimat pemantik rasa penasaran ("Tapi tunggu dulu...", "Nah di sinilah plot twist-nya...").

---

## Alur Kerja 5 Fase

### FASE 0 — Pilih Durasi, Alur Cerita & Skrip VO Siap Copas
Jika user belum menentukan durasi atau alur cerita, tawarkan pilihan cepat:

| Durasi | Target Kata VO | Jumlah Shot | Cocok Untuk |
|---|---|---|---|
| **30 detik** | 70–85 kata | 5–7 shot | Fakta cepat / plot twist tunggal |
| **1 menit** | 145–170 kata | 10–14 shot | Edukasi padat / sejarah ringkas |
| **2 menit** | 290–330 kata | 18–24 shot | Storytelling mendalam / biografi |
| **3 menit** | 430–480 kata | 26–34 shot | Mini-dokumenter lengkap |

**Aturan Skrip `VO-Ready` (Langsung Copas ke AI Voice/TTS):**
- Tulis bahasa Indonesia kasual yang akrab, hangat, mengalir seperti bercerita ke teman.
- **Semua angka ditulis dengan huruf** (contoh: `seribu sembilan ratus lima puluh tujuh`, bukan `1957`) agar TTS membaca natural.
- Bebas tanda kurung panggung/instruksi di dalam blok teks VO agar user tinggal copy-paste 1 klik.
- **Pilihan Ending**:
  - *Friendly CTA (Default)*: Tanya penonton topik apa lagi yang mau dibahas di komentar + ajak follow.
  - *Seamless Loop (Opsional)*: Kalimat terakhir menyambung mulus ke kalimat hook pertama.

Tampilkan **Alur Cerita (Beat per Shot)** + **Blok Teks VO Siap Copas**, lalu minta konfirmasi user atau tunggu file audio VO (`.wav`/`.mp3`) — atau langsung lanjut generate TTS jika diminta.

---

### FASE 1 — Peta Spasial 3D & Anchor Kamera (`PLAN.md`)
Sebelum menulis kode `story.js`, susun tabel spasial singkat untuk setiap shot:
- **Shot Name & Waktu** (`start`–`end`, `lighting` dari 8 preset: `morning_warm`, `daylight_crisp`, `golden_sunset`, `siberia_winter`, `night_cozy`, `noir_spotlight`, `rainy_mood`, `cosmic_space`).
- **Koordinat Aktor & Prop `(x, y, z)`**: Pastikan `y = DECK` (`6.0`) dan jarak antar objek `>= 1.8m`.
- **Focus Anchor & `spanW`**: Titik tengah yang dilihat kamera (`focus: [x, DECK + 1.35, z]`) dan lebar total objek (`spanW`) agar kamera Medium-Wide tidak pernah terlalu dekat.

---

### FASE 2 — Setup Proyek, Timing, Audio & `story.js`
1. Inisialisasi proyek:
   ```bash
   bash kit/tools/setup.sh ./projek
   ```
2. Ekstrak word timing + lip-sync 30fps + `.srt`:
   ```bash
   python3 ./projek/tools/timing.py voice.wav script.txt --out ./projek/work --srt
   ```
3. Mix voiceover + BGM (6 genre: `ambient_warm`, `epic_history`, `mystery_noir`, `playful_pop`, `cinematic_space`, `documentary_pulse`) + 15 Foley SFX (`sfx.json`):
   ```bash
   python3 ./projek/tools/audio.py --voice voice.wav --genre epic_history --sfx ./projek/work/sfx.json --out ./projek/work/mix.wav
   ```
4. Tulis `./projek/web/story.js` (embed data `words` dan `lipsync`, bangun setiap shot dengan `makeMC()`, `makeActor()`, `makePlatform()`, `makeOrganicHill()`, `makeLushTree()`, `makeSnowPine()`, `makeBoardTex()`, `makeEarthGlobeTex()`, dan `setReaction()`).

---

### FASE 3 — Zero-Bug QA Gate (WAJIB Sebelum Render Penuh!)
Jalankan pemeriksaan otomatis:
```bash
python3 ./projek/tools/qa_check.py ./projek
```
`qa_check.py` mengecek di Chromium sungguhan:
- Sintaks seluruh file JS (`node --check`).
- `window.qaProbe(f)` pada awal, tengah, dan akhir **setiap shot**:
  - Nol error JS/WebGL.
  - `mc_almamater` terdeteksi di **100% shot**.
  - Nol overlap 3D antar aktor/prop `collidable`.
  - Nol aktor terpotong frustum kamera & kepala aman dari zona subtitle.
- Untuk verifikasi visual zona aman TikTok, render 1 frame uji dengan `DEBUG_SAFEZONE=1`:
  ```bash
  START_FRAME=45 END_FRAME=45 DEBUG_SAFEZONE=1 python3 ./projek/tools/render.py ./projek
  ```
Perbaiki semua error jika ada sebelum lanjut ke render penuh.

---

### FASE 4 — Render, Revisi Cepat & Final Export
- **Render Penuh (Selenium `file://` — stabil di sandbox & PC lokal)**:
  ```bash
  WORKERS=4 RESUME=1 python3 ./projek/tools/render.py ./projek
  ```
  *(Alternatif PC lokal dengan Playwright: `WORKERS=4 RESUME=1 node ./projek/tools/render.mjs ./projek`)*
- **Revisi 1 Shot Saja (Super Cepat, tanpa render ulang seluruh video)**:
  ```bash
  PATCH_SHOT=shot_3_climax python3 ./projek/tools/render.py ./projek
  ```
- **Ekspor Bersih Tanpa Subtitle (Opsional untuk edit ulang di CapCut/TikTok)**:
  ```bash
  WORKERS=4 NO_SUBS=1 python3 ./projek/tools/render.py ./projek
  ```
- **Encode Final MP4 (`-14 LUFS`, H.264 CRF 17, auto QA `blackdetect`/`freezedetect`)**:
  ```bash
  bash ./projek/tools/finish.sh ./projek nama-video
  ```
- **Paket Publikasi Final**: Serahkan MP4 final (`out/nama-video.mp4`), file `work/subtitles.srt`, 3 opsi judul/caption TikTok & YouTube Shorts ber-hook, dan thumbnail 9:16 jika diminta.
