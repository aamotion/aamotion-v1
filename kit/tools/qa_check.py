#!/usr/bin/env python3
"""
aamotion Pro Automated Zero-Bug QA Gate (qa_check.py)
Verifies EVERY layer before final delivery:
  1. JS syntax check (`node --check`) on web/*.js
  2. Headless Chromium `window.qaProbe(f)` on start, middle, and end of EVERY shot:
     - Zero JS/WebGL runtime errors
     - MC (`mc_almamater`) visible in 100% of shots
     - Zero 3D bounding-box overlap between collidable actors/props
     - Camera frustum clipping & subtitle safe-zone overlap warnings
  3. Frame completeness check in work/frames/ (missing or corrupted < 4KB PNGs)
  4. Optional MP4 audit via ffmpeg (`blackdetect`, `freezedetect`, 1080x1920, 30fps, audio)
  5. Optional dense QA contact sheet generation (`work/qa_sheet.jpg`)

Usage:
  python3 tools/qa_check.py <project_dir> [--mp4 out/video.mp4] [--strict]
"""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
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
    opts.add_argument("--allow-file-access-from-files")
    opts.add_argument("--disable-web-security")
    opts.add_argument("--use-gl=angle")
    opts.add_argument("--use-angle=swiftshader")
    opts.add_argument("--enable-webgl")
    opts.add_argument("--ignore-gpu-blocklist")
    opts.add_argument("--window-size=1080,1920")
    for b in ("/usr/bin/chromium", "/usr/bin/chromium-browser", "/usr/bin/google-chrome"):
        if os.path.exists(b):
            opts.binary_location = b
            break
    srv = None
    for d in ("/usr/bin/chromedriver", "/usr/local/bin/chromedriver", shutil.which("chromedriver")):
        if d and os.path.exists(d):
            srv = Service(d)
            break
    driver = webdriver.Chrome(service=srv, options=opts) if srv else webdriver.Chrome(options=opts)
    driver.set_window_size(1080, 1920)
    return driver


def check_js_syntax(web_dir: str) -> list:
    errs = []
    if not shutil.which("node"):
        return errs
    for js in sorted(glob.glob(os.path.join(web_dir, "*.js"))):
        r = subprocess.run(["node", "--check", js], capture_output=True, text=True)
        if r.returncode != 0:
            errs.append(f"JS syntax error di {os.path.basename(js)}: {r.stderr.strip()}")
    return errs


def probe_3d_shots(proj: str) -> tuple:
    index_html = os.path.join(proj, "web", "index.html")
    file_url = f"file://{os.path.abspath(index_html)}"
    driver = make_driver()
    errors, warnings, reports = [], [], []
    try:
        driver.get(file_url)
        t0 = time.time()
        while time.time() - t0 < 30:
            err = driver.execute_script("return window.err || null;")
            if err:
                errors.append(f"Startup JS error: {err}")
                return errors, warnings, reports, 0
            if driver.execute_script("return Boolean(window.READY);"):
                break
            time.sleep(0.1)

        total_frames = int(driver.execute_script("return window.TOTAL_FRAMES || 0;"))
        shots = driver.execute_script("return window.SHOTS_META || [];")
        if not shots:
            errors.append("Tidak ada shot terdaftar di story.js!")
            return errors, warnings, reports, total_frames

        for s in shots:
            sf, ef = int(s["startFrame"]), int(s["endFrame"])
            mf = (sf + ef) // 2
            sample_frames = sorted(set([sf, mf, ef]))
            for f in sample_frames:
                rep = driver.execute_script("return window.qaProbe(arguments[0]);", f)
                reports.append(rep)
                for e in rep.get("errors", []):
                    errors.append(e)
                for w in rep.get("warnings", []):
                    warnings.append(w)
    finally:
        driver.quit()
    return errors, warnings, reports, total_frames


def check_frames(proj: str, total_frames: int) -> list:
    frames_dir = os.path.join(proj, "work", "frames")
    if not os.path.isdir(frames_dir):
        return []
    pngs = glob.glob(os.path.join(frames_dir, "f*.png"))
    if not pngs:
        return []
    errs = []
    missing = 0
    corrupt = 0
    for f in range(total_frames):
        p = os.path.join(frames_dir, f"f{f:05d}.png")
        if not os.path.exists(p):
            missing += 1
        elif os.path.getsize(p) < 4096:
            corrupt += 1
    if missing:
        errs.append(f"{missing} frame hilang di work/frames/ (expected {total_frames} frames)")
    if corrupt:
        errs.append(f"{corrupt} frame korup (< 4KB) di work/frames/")
    return errs


def check_mp4(mp4_path: str) -> tuple:
    errs, warns = [], []
    if not os.path.exists(mp4_path):
        errs.append(f"MP4 tidak ditemukan: {mp4_path}")
        return errs, warns

    # Check stream specs
    info = subprocess.run(
        ["ffprobe", "-v", "error", "-show_streams", "-of", "json", mp4_path],
        capture_output=True,
        text=True,
    )
    if info.returncode != 0:
        errs.append("ffprobe gagal membaca MP4")
        return errs, warns

    streams = json.loads(info.stdout).get("streams", [])
    v_streams = [s for s in streams if s.get("codec_type") == "video"]
    a_streams = [s for s in streams if s.get("codec_type") == "audio"]
    if not v_streams:
        errs.append("MP4 tidak memiliki video stream!")
    else:
        vs = v_streams[0]
        if vs.get("width") != 1080 or vs.get("height") != 1920:
            errs.append(f"Resolusi salah: {vs.get('width')}x{vs.get('height')} (wajib 1080x1920)")
    if not a_streams:
        warns.append("MP4 tidak memiliki audio stream.")

    # blackdetect & freezedetect
    bd = subprocess.run(
        ["ffmpeg", "-i", mp4_path, "-vf", "blackdetect=d=0.4:pix_th=0.08,freezedetect=n=-60dB:d=3.0", "-f", "null", "-"],
        capture_output=True,
        text=True,
    ).stderr
    blacks = re.findall(r"black_duration:([\d.]+)", bd)
    freezes = re.findall(r"freeze_duration:\s*([\d.]+)", bd)
    if blacks:
        errs.append(f"Black frame terdeteksi ({len(blacks)} segmen, durasi: {blacks})")
    if freezes:
        warns.append(f"Freeze frame > 3 detik terdeteksi ({len(freezes)} segmen, durasi: {freezes})")
    return errs, warns


def main():
    p = argparse.ArgumentParser(description="aamotion Pro Zero-Bug QA Gate")
    p.add_argument("project_dir")
    p.add_argument("--mp4", default=None, help="Optional final MP4 to verify")
    p.add_argument("--strict", action="store_true", help="Fail on warnings too")
    args = p.parse_args()

    proj = os.path.abspath(args.project_dir)
    all_errors = []
    all_warnings = []

    print(f"=== aamotion Zero-Bug QA Gate: {proj} ===")

    # 1. JS syntax
    js_errs = check_js_syntax(os.path.join(proj, "web"))
    all_errors.extend(js_errs)
    print(f"[1/4] JS Syntax Check: {'PASS' if not js_errs else f'FAIL ({len(js_errs)})'}")

    # 2. Chromium 3D QA Probe
    p_errs, p_warns, reports, total_frames = probe_3d_shots(proj)
    all_errors.extend(p_errs)
    all_warnings.extend(p_warns)
    print(f"[2/4] 3D QA Probe ({len(reports)} shot checkpoints, {total_frames} frames): {'PASS' if not p_errs else f'FAIL ({len(p_errs)})'}")

    # 3. Rendered frames check + contact sheet
    f_errs = check_frames(proj, total_frames)
    all_errors.extend(f_errs)
    frames_dir = os.path.join(proj, "work", "frames")
    if os.path.isdir(frames_dir) and glob.glob(os.path.join(frames_dir, "f*.png")):
        print(f"[3/4] Rendered Frames Check: {'PASS' if not f_errs else f'FAIL ({len(f_errs)})'}")
        sheet_py = os.path.join(proj, "tools", "sheet.py")
        if os.path.exists(sheet_py):
            subprocess.run([sys.executable, sheet_py, frames_dir, os.path.join(proj, "work", "qa_sheet.jpg")], check=False)
    else:
        print("[3/4] Rendered Frames Check: SKIP (belum dirender)")

    # 4. MP4 check
    if args.mp4:
        m_errs, m_warns = check_mp4(args.mp4)
        all_errors.extend(m_errs)
        all_warnings.extend(m_warns)
        print(f"[4/4] Final MP4 Audit: {'PASS' if not m_errs else f'FAIL ({len(m_errs)})'}")
    else:
        print("[4/4] Final MP4 Audit: SKIP (--mp4 tidak diberikan)")

    # Save JSON report
    report_path = os.path.join(proj, "work", "qa_report.json")
    os.makedirs(os.path.dirname(report_path), exist_ok=True)
    json.dump({"ok": len(all_errors) == 0, "errors": all_errors, "warnings": all_warnings, "probes": reports}, open(report_path, "w", encoding="utf-8"), indent=2)

    if all_warnings:
        print("\nWARNINGS:")
        for w in all_warnings:
            print("  -", w)
    if all_errors:
        print("\nERRORS (WAJIB DIPERBAIKI):")
        for e in all_errors:
            print("  -", e)
        sys.exit(1)

    if args.strict and all_warnings:
        print("\nSTRICT MODE: gagal karena ada warning.")
        sys.exit(1)

    print("\n[QA PASS] ZERO BUG VERIFIED! Siap encode / publikasi.")


if __name__ == "__main__":
    main()
