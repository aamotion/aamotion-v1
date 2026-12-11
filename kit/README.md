# aamotion Pro 3D Toon Kit

Owner: **aamotion**
Engine 3D vertikal 9:16 (`1080x1920`, `30fps`) untuk animasi karakter bean-head 2D ber-outline tinta di dalam dunia 3D cel-shaded Three.js.

## Struktur Folder
- `vendor/three.module.js` — Three.js r160 ES Module (offline-ready)
- `vendor/toon.ts` — Core 2D bean-head renderer & pen library
- `engine/index.html` — Dual-layer canvas (`#c` WebGL 3D + `#hud` 2D subtitle & safe-zone)
- `engine/main.js` — Core 3D renderer, 4-layer lighting, pure-white word-by-word subtitle engine, `autoPullbackZ`, dan `window.qaProbe(f)`
- `engine/motion.js` — Easing, Catmull-Rom spline, `camFromKeys` (`creep=0`), `autoPullbackZ`, `idle`, `blinkAt`, `walk`, `lipSyncAt`, `SAFE_ZONE`
- `engine/presets.js` — 8 preset pencahayaan sinematik (`LIGHT_PRESETS`), `makePlatform` (anti Z-fighting), `makeOrganicHill`, `makeLushTree`, `makeSnowPine`, `makeCloud`, `makeEarthGlobeTex`, `makeBoardTex` (anti-mirror), `drawSafeZoneOverlay`
- `engine/roman.js` — 29 outfit (`mc_almamater` wajib + karakter sejarah/modern/sains) + 8 Reaction FX (`?`, `!`, `idea`, `sweat`, `anger`, `sparkle`, `heart`, `z`)
- `engine/paint.js` — Tekstur kanvas prosedural (kayu, batu, air, dinding, rumput)
- `engine/story.example.js` — Template 2 shot (6 detik) siap uji coba
- `tools/setup.sh` — Inisialisasi proyek baru + auto-strip `toon.ts` (Node >=22.6 atau Python `strip_ts.py` fallback)
- `tools/timing.py` — Ekstrak `words.json`, `phrases.json`, `lipsync.json` (30fps), dan `subtitles.srt` (`--srt`)
- `tools/audio.py` — 6 genre BGM prosedural + 15 Foley SFX + mixer voiceover auto-ducking
- `tools/qa_check.py` — Zero-Bug QA Gate (JS syntax, Chromium `window.qaProbe(f)`, MC 100%, 3D overlap, frustum, `blackdetect`/`freezedetect`, contact sheet)
- `tools/render.py` — Renderer multi-worker Selenium (`file://`, `RESUME=1`, `PATCH_SHOT`, `DEBUG_SAFEZONE=1`, `NO_SUBS=1`)
- `tools/render.mjs` — Renderer alternatif Playwright untuk PC lokal
- `tools/sheet.py` — Generator contact sheet QA
- `tools/finish.sh` — Encoder H.264 CRF 17 + `-14 LUFS` AAC 192k + auto QA Gate

## Quick Start
```bash
bash tools/setup.sh ./projek-pertama
python3 ./projek-pertama/tools/timing.py voice.wav script.txt --out ./projek-pertama/work --srt
python3 ./projek-pertama/tools/audio.py --voice voice.wav --genre ambient_warm --out ./projek-pertama/work/mix.wav
python3 ./projek-pertama/tools/qa_check.py ./projek-pertama
python3 ./projek-pertama/tools/render.py ./projek-pertama
bash ./projek-pertama/tools/finish.sh ./projek-pertama hasil-final
```
