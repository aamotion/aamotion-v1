#!/usr/bin/env python3
"""
aamotion Pro Multi-Worker Selenium Chromium Renderer (render.py)
Uses direct file:// loading with SwiftShader WebGL so it runs reliably offline,
in cloud sandboxes (no localhost proxy failures), and on local PCs.

Usage:
  python3 tools/render.py <project_dir>

Environment Variables:
  WORKERS=4           Parallel headless Chromium workers (default: 4)
  RESUME=1            Skip already rendered valid PNG frames (> 4KB)
  PATCH_SHOT=<name>   Re-render ONLY a single shot by name or 0-based index (fast revision!)
  DEBUG_SAFEZONE=1    Overlay TikTok/Reels/Shorts Safe-Zone guides on rendered frames
  NO_SUBS=1           Render clean frames without subtitles into work/frames_nosubs/
  START_FRAME=0       Optional explicit start frame
  END_FRAME=100       Optional explicit end frame (inclusive)
  CHUNK_SIZE=500      Log progress per batch chunk (for 2-3 minute videos)
"""
import concurrent.futures
import os
import shutil
import sys
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service


def make_driver():
    opts = Options()
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-gpu-sandbox")
    opts.add_argument("--allow-file-access-from-files")
    opts.add_argument("--disable-web-security")
    opts.add_argument("--use-gl=angle")
    opts.add_argument("--use-angle=swiftshader")
    opts.add_argument("--enable-webgl")
    opts.add_argument("--ignore-gpu-blocklist")
    opts.add_argument("--window-size=1080,1920")
    opts.add_argument("--force-device-scale-factor=1")
    opts.add_argument("--hide-scrollbars")

    for bin_path in ("/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"):
        if os.path.exists(bin_path):
            opts.binary_location = bin_path
            break

    service = None
    for drv_path in ("/usr/bin/chromedriver", "/usr/local/bin/chromedriver", shutil.which("chromedriver")):
        if drv_path and os.path.exists(drv_path):
            service = Service(drv_path)
            break

    driver = webdriver.Chrome(service=service, options=opts) if service else webdriver.Chrome(options=opts)
    driver.set_window_size(1080, 1920)
    # Enforce exact 1080x1920 viewport via CDP
    try:
        driver.execute_cdp_cmd(
            "Emulation.setDeviceMetricsOverride",
            {"width": 1080, "height": 1920, "deviceScaleFactor": 1, "mobile": False},
        )
    except Exception:
        pass
    return driver


def wait_ready(driver, timeout=30.0):
    t0 = time.time()
    while time.time() - t0 < timeout:
        err = driver.execute_script("return window.err || null;")
        if err:
            raise RuntimeError(f"Page JS error: {err}")
        if driver.execute_script("return Boolean(window.READY);"):
            return
        time.sleep(0.1)
    raise TimeoutError("Timed out waiting for window.READY in index.html")


def render_worker(worker_id, file_url, frames, out_dir, debug_safezone, no_subs):
    driver = make_driver()
    done = 0
    try:
        driver.get(file_url)
        wait_ready(driver)
        driver.execute_script(
            "window.DEBUG_SAFEZONE = arguments[0]; window.NO_SUBS = arguments[1];",
            debug_safezone,
            no_subs,
        )
        for f in frames:
            out_path = os.path.join(out_dir, f"f{f:05d}.png")
            driver.execute_script("window.renderFrame(arguments[0]);", f)
            err = driver.execute_script("return window.err || null;")
            if err:
                raise RuntimeError(f"JS error at frame {f}: {err}")
            png = driver.get_screenshot_as_png()
            with open(out_path, "wb") as fp:
                fp.write(png)
            done += 1
            if done % 50 == 0:
                print(f"  [worker {worker_id}] {done}/{len(frames)} frames rendered...", flush=True)
    finally:
        driver.quit()
    return done


def main():
    if len(sys.argv) < 2:
        print("Usage: python3 tools/render.py <project_dir>")
        sys.exit(1)

    proj = os.path.abspath(sys.argv[1])
    index_html = os.path.join(proj, "web", "index.html")
    if not os.path.exists(index_html):
        print(f"[render] ERROR: {index_html} tidak ditemukan.")
        sys.exit(1)

    workers = max(1, int(os.environ.get("WORKERS", "4")))
    resume = os.environ.get("RESUME", "0") == "1"
    debug_safezone = os.environ.get("DEBUG_SAFEZONE", "0") == "1"
    no_subs = os.environ.get("NO_SUBS", "0") == "1"
    patch_shot = os.environ.get("PATCH_SHOT", "").strip()

    out_dir = os.path.join(proj, "work", "frames_nosubs" if no_subs else "frames")
    os.makedirs(out_dir, exist_ok=True)
    file_url = f"file://{index_html}"

    # Probe metadata from page once
    probe = make_driver()
    try:
        probe.get(file_url)
        wait_ready(probe)
        total_frames = int(probe.execute_script("return window.TOTAL_FRAMES || 1;"))
        shots_meta = probe.execute_script("return window.SHOTS_META || [];")
    finally:
        probe.quit()

    start_f = int(os.environ.get("START_FRAME", "0"))
    end_f = int(os.environ.get("END_FRAME", str(total_frames - 1)))

    if patch_shot:
        matched = None
        for s in shots_meta:
            if str(s["index"]) == patch_shot or s["name"] == patch_shot:
                matched = s
                break
        if not matched:
            print(f"[render] ERROR: PATCH_SHOT='{patch_shot}' tidak ditemukan. Shots tersedia: {[s['name'] for s in shots_meta]}")
            sys.exit(1)
        start_f = matched["startFrame"]
        end_f = matched["endFrame"]
        resume = False  # Always overwrite patched shot frames
        print(f"[render] PATCH_SHOT='{matched['name']}' -> frames {start_f}..{end_f}")

    start_f = max(0, start_f)
    end_f = min(total_frames - 1, end_f)

    todo = []
    for f in range(start_f, end_f + 1):
        p = os.path.join(out_dir, f"f{f:05d}.png")
        if resume and os.path.exists(p) and os.path.getsize(p) > 4096:
            continue
        todo.append(f)

    if not todo:
        print(f"[render] Semua {end_f - start_f + 1} frame sudah ada (RESUME=1). Selesai!")
        return

    t0 = time.time()
    print(f"[render] Rendering {len(todo)} frames ({start_f}..{end_f}) via {workers} worker(s) -> {out_dir}")
    # Interleave frames across workers for balanced load
    buckets = [todo[i::workers] for i in range(workers)]
    buckets = [b for b in buckets if b]

    with concurrent.futures.ThreadPoolExecutor(max_workers=len(buckets)) as ex:
        futs = [
            ex.submit(render_worker, idx, file_url, b, out_dir, debug_safezone, no_subs)
            for idx, b in enumerate(buckets)
        ]
        for fut in concurrent.futures.as_completed(futs):
            fut.result()

    elapsed = time.time() - t0
    fps_rate = len(todo) / max(0.01, elapsed)
    print(f"[render] DONE! {len(todo)} frames in {elapsed:.1f}s ({fps_rate:.1f} frames/s)")


if __name__ == "__main__":
    main()
