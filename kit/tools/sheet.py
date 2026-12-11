#!/usr/bin/env python3
"""
aamotion Pro Dense Contact Sheet Generator (sheet.py)
Usage:
  python3 tools/sheet.py <frames_dir> <out.jpg> [--cols 5] [--max 20] [--width 270]
"""
import argparse
import glob
import math
import os
import sys
from PIL import Image, ImageDraw


def build_sheet(frames_dir: str, out_path: str, cols: int = 5, max_frames: int = 20, thumb_w: int = 270):
    files = sorted(glob.glob(os.path.join(frames_dir, "*.png")))
    if not files:
        print(f"[sheet] Tidak ada PNG di {frames_dir}")
        sys.exit(1)

    if len(files) > max_frames:
        step = len(files) / max_frames
        files = [files[min(len(files) - 1, int(i * step))] for i in range(max_frames)]

    sample = Image.open(files[0])
    thumb_h = int(thumb_w * (sample.height / sample.width))
    rows = math.ceil(len(files) / cols)
    pad = 8
    sheet = Image.new("RGB", (cols * (thumb_w + pad) + pad, rows * (thumb_h + pad) + pad), (18, 20, 26))
    draw = ImageDraw.Draw(sheet)

    for idx, fp in enumerate(files):
        r, c = divmod(idx, cols)
        x = pad + c * (thumb_w + pad)
        y = pad + r * (thumb_h + pad)
        im = Image.open(fp).convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y))
        name = os.path.basename(fp).replace(".png", "")
        draw.rectangle([x + 4, y + 4, x + 98, y + 26], fill=(0, 0, 0))
        draw.text((x + 10, y + 9), name, fill=(255, 255, 255))

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    sheet.save(out_path, quality=88)
    print(f"[sheet] Saved {len(files)} frames ({cols}x{rows}) -> {out_path}")


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("frames_dir")
    p.add_argument("out_path")
    p.add_argument("--cols", type=int, default=5)
    p.add_argument("--max", type=int, default=20)
    p.add_argument("--width", type=int, default=270)
    args = p.parse_args()
    build_sheet(args.frames_dir, args.out_path, args.cols, args.max, args.width)
