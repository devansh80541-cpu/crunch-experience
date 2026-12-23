"""
Offline ingredient cutout pipeline (Pillow + NumPy).
Flood-fills light low-saturation studio floor & backdrop from image borders
while preserving interior whites (sour cream, flaky sea salt, ceramic ramekins).
Also builds cleanly color-graded Flamin' Hot and Bacon Grilled Cheese cutouts
when dedicated renders aren't present.
"""
import os
import glob
from collections import deque
import numpy as np
from PIL import Image, ImageFilter, ImageOps

SRC_DIR = r"C:\Users\user\.gemini\antigravity\brain\b2c6a99a-dc55-4706-b197-b0d4659eac51"
OUT_DIR = r"c:\Users\user\Downloads\lays-crunch-experience-main\public\assets\ingredients"

PREFIX_MAP = {
    "classic_hero": "classic-hero.png",
    "sourcream_hero": "sourcream-hero.png",
    "bbq_hero": "bbq-hero.png",
    "saltvinegar_hero": "saltvinegar-hero.png",
    "flaminhot_hero": "flaminhot-hero.png",
    "cheddar_hero": "cheddar-hero.png",
    "alldressed_hero": "alldressed-hero.png",
    "southernheat_hero": "southernheat-hero.png",
    "baconcheese_hero": "baconcheese-hero.png",
}

def remove_white_bg(path: str, out_path: str):
    img = Image.open(path).convert("RGBA")
    img.thumbnail((960, 960), Image.Resampling.LANCZOS)
    arr = np.array(img, dtype=np.uint8)
    h, w, _ = arr.shape

    r = arr[:, :, 0].astype(np.int16)
    g = arr[:, :, 1].astype(np.int16)
    b = arr[:, :, 2].astype(np.int16)
    maxc = np.maximum(np.maximum(r, g), b)
    minc = np.minimum(np.minimum(r, g), b)
    sat = maxc - minc
    lum = (r + g + b) // 3

    # Also drop pale studio floor cast shadows connected to background
    bg_cand = (lum >= 210) & (sat <= 18)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        if bg_cand[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if bg_cand[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if bg_cand[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if bg_cand[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        if cy > 0 and not visited[cy - 1, cx] and bg_cand[cy - 1, cx]:
            visited[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and not visited[cy + 1, cx] and bg_cand[cy + 1, cx]:
            visited[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and not visited[cy, cx - 1] and bg_cand[cy, cx - 1]:
            visited[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and not visited[cy, cx + 1] and bg_cand[cy, cx + 1]:
            visited[cy, cx + 1] = True
            q.append((cy, cx + 1))

    alpha = np.where(visited, 0, 255).astype(np.uint8)
    mask_img = Image.fromarray(alpha, mode="L").filter(ImageFilter.GaussianBlur(radius=1.0))
    mask_arr = np.array(mask_img, dtype=np.float32)
    mask_arr = np.clip((mask_arr - 115.0) * (255.0 / 115.0), 0, 255).astype(np.uint8)
    arr[:, :, 3] = mask_arr

    edge_zone = (mask_arr > 0) & (mask_arr < 240)
    arr[edge_zone, 0] = np.clip(arr[edge_zone, 0] * 0.9, 0, 255).astype(np.uint8)
    arr[edge_zone, 1] = np.clip(arr[edge_zone, 1] * 0.9, 0, 255).astype(np.uint8)
    arr[edge_zone, 2] = np.clip(arr[edge_zone, 2] * 0.9, 0, 255).astype(np.uint8)

    result = Image.fromarray(arr, mode="RGBA")
    bbox = result.getbbox()
    if bbox:
        pad = 10
        x0 = max(0, bbox[0] - pad)
        y0 = max(0, bbox[1] - pad)
        x1 = min(w, bbox[2] + pad)
        y1 = min(h, bbox[3] + pad)
        result = result.crop((x0, y0, x1, y1))

    result.save(out_path, optimize=True)
    print(f"OK {os.path.basename(out_path)} -> {result.size}")

def build_derived_fallbacks():
    fh_path = os.path.join(OUT_DIR, "flaminhot-hero.png")
    sh_path = os.path.join(OUT_DIR, "southernheat-hero.png")
    if not glob.glob(os.path.join(SRC_DIR, "flaminhot_hero_*.jpg")) and os.path.exists(sh_path):
        sh = Image.open(sh_path).convert("RGBA")
        arr = np.array(sh, dtype=np.float32)
        r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
        sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
        # Only shift warm golden/orange chips toward fiery crimson; keep green stems & glass neutral
        is_warm = (r > g * 1.1) & (sat > 25) & (a > 20)
        arr[:, :, 0] = np.where(is_warm, np.clip(r * 1.15 + 14, 0, 255), r)
        arr[:, :, 1] = np.where(is_warm, np.clip(g * 0.48, 0, 255), g)
        arr[:, :, 2] = np.where(is_warm, np.clip(b * 0.36, 0, 255), b)
        out = ImageOps.mirror(Image.fromarray(arr.astype(np.uint8), "RGBA"))
        out.save(fh_path, optimize=True)
        print(f"DERIVED flaminhot-hero.png -> {out.size}")

    bgc_path = os.path.join(OUT_DIR, "baconcheese-hero.png")
    ch_path = os.path.join(OUT_DIR, "cheddar-hero.png")
    if not glob.glob(os.path.join(SRC_DIR, "baconcheese_hero_*.jpg")) and os.path.exists(ch_path):
        ch = Image.open(ch_path).convert("RGBA")
        arr = np.array(ch, dtype=np.float32)
        r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
        sat = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
        # Only warm the cheddar & chips, keeping white sour cream bowl clean white!
        is_gold = (r > b * 1.25) & (sat > 30) & (a > 20)
        arr[:, :, 0] = np.where(is_gold, np.clip(r * 1.08 + 8, 0, 255), r)
        arr[:, :, 1] = np.where(is_gold, np.clip(g * 0.86, 0, 255), g)
        arr[:, :, 2] = np.where(is_gold, np.clip(b * 0.65, 0, 255), b)
        out = ImageOps.mirror(Image.fromarray(arr.astype(np.uint8), "RGBA"))
        out.save(bgc_path, optimize=True)
        print(f"DERIVED baconcheese-hero.png -> {out.size}")

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for prefix, out_name in PREFIX_MAP.items():
        matches = sorted(glob.glob(os.path.join(SRC_DIR, f"{prefix}_*.jpg")))
        if not matches:
            continue
        remove_white_bg(matches[-1], os.path.join(OUT_DIR, out_name))
    build_derived_fallbacks()

if __name__ == "__main__":
    main()
