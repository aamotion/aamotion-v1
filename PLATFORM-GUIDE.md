# Panduan Multi-Platform — aamotion Pro

Paket **aamotion Pro** dirancang portabel agar bisa dipakai di **AI manapun** dan **perangkat apapun** (cloud maupun PC lokal).

---

## 1. Google Gemini (Skills / Gems / Gemini Pro)
- **Via Gemini Skills**: Impor folder berisi `SKILL.md`, `PLATFORM-GUIDE.md`, dan isi `aamotion-kit.zip` (`kit/`) ke Skills Manager dengan nama `aamotion`.
- **Via Gemini Gems / Chat Biasa**: Upload `SKILL.md` + `aamotion-kit.zip` ke chat atau Knowledge Gem, lalu ketik:
  > *"Pakai skill aamotion. Buatkan plan video durasi 1 menit tentang [topik], lengkap dengan alur cerita dan teks VO siap copas."*

## 2. Claude (Claude Projects / Claude Code)
- **Claude Projects (Web/Desktop)**: Upload `SKILL.md` dan `AI-Master-Playbook-aamotion.pdf` ke Project Knowledge, lalu tempel ringkasan aturan `SKILL.md` di Project Instructions.
- **Claude Code (Terminal / Lokal)**: Ekstrak `aamotion-kit.zip` ke folder kerja, taruh `SKILL.md` di root proyek sebagai `CLAUDE.md` atau `.claude/skills/aamotion/SKILL.md`, lalu jalankan perintah render langsung di terminal.

## 3. ChatGPT (Custom GPT / ChatGPT Plus)
- Upload `SKILL.md` dan `aamotion-kit.zip` ke Knowledge Custom GPT (aktifkan Code Interpreter).
- Untuk merender WebGL 3D penuh di lokal, minta ChatGPT menghasilkan `story.js` + `words.json` + `sfx.json`, lalu jalankan `render.py` di PC lokal.

## 4. Cursor / Google Antigravity / Windsurf IDE
- Ekstrak `aamotion-kit.zip` ke folder workspace.
- Salin `SKILL.md` ke `.cursor/rules/aamotion.mdc` (atau `.agent/skills/aamotion/SKILL.md` di Antigravity).
- Agen IDE akan otomatis mengikuti aturan kamera Medium-Wide, subtitle putih per kata, dan menjalankan `qa_check.py` + `render.py` lokal.

## 5. Menjalankan di PC Lokal (Windows / macOS / Linux)
### Prasyarat Minimal
1. **Python 3.10+** (`pip install selenium pillow`)
2. **FFmpeg** (pastikan `ffmpeg` dan `ffprobe` ada di PATH)
3. **Google Chrome / Chromium** (+ `chromedriver`, otomatis dikelola Selenium 4.6+)
4. **Node.js 18+** (opsional untuk `node --check` dan `render.mjs` Playwright)

### Perintah Render Cepat di PC Lokal
```bash
# 1. Ekstrak aamotion-kit.zip -> folder kit/
bash kit/tools/setup.sh ./projek-saya

# 2. Proses audio VO & ekstrak timing + lip-sync + SRT
python3 ./projek-saya/tools/timing.py voice.wav script.txt --out ./projek-saya/work --srt

# 3. Mix BGM & Foley SFX
python3 ./projek-saya/tools/audio.py --voice voice.wav --genre ambient_warm --out ./projek-saya/work/mix.wav

# 4. Cek Bug 3D Otomatis (wajib PASS sebelum render!)
python3 ./projek-saya/tools/qa_check.py ./projek-saya

# 5. Render (bisa di-pause & lanjut lagi dengan RESUME=1)
WORKERS=4 RESUME=1 python3 ./projek-saya/tools/render.py ./projek-saya

# 6. Encode Final MP4 (-14 LUFS, 1080x1920 30fps)
bash ./projek-saya/tools/finish.sh ./projek-saya video-final
```

### Mode Khusus
- **Cek Zona Aman TikTok**: `START_FRAME=30 END_FRAME=30 DEBUG_SAFEZONE=1 python3 ./projek-saya/tools/render.py ./projek-saya`
- **Revisi 1 Shot Saja**: `PATCH_SHOT=shot_2_reveal python3 ./projek-saya/tools/render.py ./projek-saya`
- **Ekspor Bersih Tanpa Subtitle**: `NO_SUBS=1 python3 ./projek-saya/tools/render.py ./projek-saya`
- **Tanpa Browser / WebGL (Fallback)**: Jika platform AI tidak punya Chromium, gunakan `SKILL.md` untuk menghasilkan skrip VO + `PLAN.md` + `story.js` lengkap, lalu render di PC lokal dengan 1 perintah `render.py`.
