#!/usr/bin/env bash
# aamotion Pro Project Initializer
# Usage: bash tools/setup.sh <project_dir>
set -euo pipefail

KIT="$(cd "$(dirname "$0")/.." && pwd)"
P="${1:?Usage: bash tools/setup.sh <project_dir>}"

mkdir -p "$P/web/lib" "$P/work/frames" "$P/stills" "$P/out" "$P/tools"

# 1. Copy 3D engine files
cp "$KIT/engine/index.html" "$P/web/"
cp "$KIT/engine/main.js" "$P/web/"
cp "$KIT/engine/motion.js" "$P/web/"
cp "$KIT/engine/paint.js" "$P/web/"
cp "$KIT/engine/presets.js" "$P/web/"
cp "$KIT/engine/roman.js" "$P/web/"

# Copy story.example.js -> web/story.js only if story.js doesn't exist yet
if [ ! -f "$P/web/story.js" ]; then
  cp "$KIT/engine/story.example.js" "$P/web/story.js"
fi

# 2. Copy vendor Three.js
if [ ! -f "$P/web/lib/three.module.js" ]; then
  cp "$KIT/vendor/three.module.js" "$P/web/lib/three.module.js"
fi

# 3. Copy all Pro tools into project/tools/
cp "$KIT"/tools/*.py "$KIT"/tools/*.sh "$KIT"/tools/*.mjs "$P/tools/" 2>/dev/null || true
chmod +x "$P/tools/"*.sh 2>/dev/null || true

# 4. Build web/toon.js from vendor/toon.ts + engine/roman.js
# Supports Node >= 22.6 native stripTypeScriptTypes OR Python fallback (Node 18/20)
TOON_SRC="$KIT/vendor/toon.ts"
if node -e "const m=require('node:module'); process.exit(typeof m.stripTypeScriptTypes === 'function' ? 0 : 1)" 2>/dev/null; then
  node -e "const m=require('node:module'),fs=require('fs');fs.writeFileSync('$P/work/toonbase.js',m.stripTypeScriptTypes(fs.readFileSync('$TOON_SRC','utf8'),{mode:'transform'}))"
  echo "[setup] Built toonbase.js via Node stripTypeScriptTypes"
else
  python3 "$KIT/tools/strip_ts.py" "$TOON_SRC" "$P/work/toonbase.js"
  echo "[setup] Built toonbase.js via Python strip_ts.py fallback"
fi

cat "$P/work/toonbase.js" "$P/web/roman.js" > "$P/web/toon.js"

echo '{"type":"module"}' > "$P/web/package.json"

# 5. Verify JS syntax immediately
if command -v node >/dev/null 2>&1; then
  node --check "$P/web/toon.js"
  node --check "$P/web/main.js"
  node --check "$P/web/motion.js"
  node --check "$P/web/presets.js"
  node --check "$P/web/story.js"
  echo "[setup] All JS modules passed syntax check!"
fi

echo "[aamotion] Project ready at: $P"
echo "  Next steps:"
echo "    1. Run timing:  python3 $P/tools/timing.py voice.wav script.txt --out $P/work --srt"
echo "    2. Mix audio:   python3 $P/tools/audio.py --voice voice.wav --genre ambient_warm --out $P/work/mix.wav"
echo "    3. QA check:    python3 $P/tools/qa_check.py $P"
echo "    4. Render:      python3 $P/tools/render.py $P"
echo "    5. Final MP4:   bash $P/tools/finish.sh $P my-video"
