#!/usr/bin/env python3
"""
Batch-mat all 153 word illustrations (public/art/words/*.webp) and 8 stage badges
(public/art/badges/*.webp) from opaque warm-cream squares into clean alpha-transparent
RGBA WebP stickers with smooth anti-aliased edges and background decontamination.

Uses border-seeded BFS flood-fill (NEVER global color replacement) so interior white
highlights (clouds, eggs, teeth, bunny fur, cake frosting, bone, snow) stay 100% intact.
"""
from __future__ import annotations

import math
import statistics
from collections import deque
from pathlib import Path
from PIL import Image

ROOT = Path("/home/antigravity/sung1011/nb_cvc")
WORDS_DIR = ROOT / "public" / "art" / "words"
BADGES_DIR = ROOT / "public" / "art" / "badges"


def estimate_bg_color(pixels: list[tuple[int, int, int, int]], w: int, h: int) -> tuple[float, float, float]:
    """Estimate background RGB from bright low-saturation border pixels."""
    border_rgb: list[tuple[int, int, int]] = []
    for x in range(w):
        for y in (0, 1, h - 2, h - 1):
            r, g, b, a = pixels[y * w + x]
            if a > 200 and min(r, g, b) > 205 and (max(r, g, b) - min(r, g, b)) < 36:
                border_rgb.append((r, g, b))
    for y in range(h):
        for x in (0, 1, w - 2, w - 1):
            r, g, b, a = pixels[y * w + x]
            if a > 200 and min(r, g, b) > 205 and (max(r, g, b) - min(r, g, b)) < 36:
                border_rgb.append((r, g, b))
    if not border_rgb:
        return (252.0, 250.0, 246.0)
    return (
        statistics.median(c[0] for c in border_rgb),
        statistics.median(c[1] for c in border_rgb),
        statistics.median(c[2] for c in border_rgb),
    )


def color_dist(r: int, g: int, b: int, bg: tuple[float, float, float]) -> float:
    dr = r - bg[0]
    dg = g - bg[1]
    db = b - bg[2]
    return math.sqrt(dr * dr + dg * dg + db * db)


def mat_image(path: Path, bg_tol: float = 28.0) -> tuple[float, int]:
    """Convert opaque cream-background WebP into anti-aliased RGBA sticker WebP."""
    im = Image.open(path).convert("RGBA")
    w, h = im.size
    pixels = list(im.getdata())
    n = w * h

    # If already alpha-matted (at least 10% transparent border), skip re-matting
    border_trans = sum(
        1 for x in range(w) if pixels[x][3] < 20 or pixels[(h - 1) * w + x][3] < 20
    )
    if border_trans > w:
        opaque = sum(1 for p in pixels if p[3] > 128) / n
        return opaque, path.stat().st_size

    bg = estimate_bg_color(pixels, w, h)
    dists = [color_dist(r, g, b, bg) for (r, g, b, _a) in pixels]

    # 1. Border-seeded 4-connected BFS flood fill for strict background region
    bg_mask = bytearray(n)
    q: deque[int] = deque()

    def try_seed(idx: int) -> None:
        if bg_mask[idx]:
            return
        r, g, b, _a = pixels[idx]
        if dists[idx] <= bg_tol and min(r, g, b) >= 210:
            bg_mask[idx] = 1
            q.append(idx)

    for x in range(w):
        try_seed(x)
        try_seed((h - 1) * w + x)
    for y in range(h):
        try_seed(y * w)
        try_seed(y * w + (w - 1))

    while q:
        idx = q.popleft()
        x = idx % w
        y = idx // w
        if x > 0:
            try_seed(idx - 1)
        if x + 1 < w:
            try_seed(idx + 1)
        if y > 0:
            try_seed(idx - w)
        if y + 1 < h:
            try_seed(idx + w)

    # 2. Identify 1px & 2px boundary rings outside bg_mask for smooth anti-aliased feathering
    ring1 = bytearray(n)
    for idx in range(n):
        if bg_mask[idx]:
            continue
        x = idx % w
        y = idx // w
        if (
            (x > 0 and bg_mask[idx - 1])
            or (x + 1 < w and bg_mask[idx + 1])
            or (y > 0 and bg_mask[idx - w])
            or (y + 1 < h and bg_mask[idx + w])
        ):
            ring1[idx] = 1

    ring2 = bytearray(n)
    for idx in range(n):
        if bg_mask[idx] or ring1[idx]:
            continue
        x = idx % w
        y = idx // w
        if (
            (x > 0 and ring1[idx - 1])
            or (x + 1 < w and ring1[idx + 1])
            or (y > 0 and ring1[idx - w])
            or (y + 1 < h and ring1[idx + w])
        ):
            ring2[idx] = 1

    # 3. Compose output RGBA with background color decontamination on semi-transparent fringe
    out = [None] * n
    bg_r, bg_g, bg_b = bg
    opaque_count = 0

    for idx in range(n):
        r, g, b, _a = pixels[idx]
        if bg_mask[idx]:
            out[idx] = (255, 255, 255, 0)
            continue

        d = dists[idx]
        if ring1[idx]:
            # Smooth ramp from dist=12..54 -> alpha=0..1
            alpha_f = max(0.0, min(1.0, (d - 12.0) / 42.0))
            if alpha_f < 0.04:
                out[idx] = (255, 255, 255, 0)
                continue
            # Gentle decontamination removes cream fringe against pure white or sky blue
            if alpha_f < 0.96:
                inv = 1.0 - alpha_f
                denom = max(alpha_f, 0.25)
                nr = int(max(0, min(255, round((r - inv * bg_r) / denom))))
                ng = int(max(0, min(255, round((g - inv * bg_g) / denom))))
                nb = int(max(0, min(255, round((b - inv * bg_b) / denom))))
                na = int(round(alpha_f * 255))
                out[idx] = (nr, ng, nb, na)
                if na > 128:
                    opaque_count += 1
                continue

        if ring2[idx] and d < 42.0:
            alpha_f = max(0.35, min(1.0, (d - 6.0) / 36.0))
            inv = 1.0 - alpha_f
            denom = max(alpha_f, 0.35)
            nr = int(max(0, min(255, round((r - inv * bg_r) / denom))))
            ng = int(max(0, min(255, round((g - inv * bg_g) / denom))))
            nb = int(max(0, min(255, round((b - inv * bg_b) / denom))))
            na = int(round(alpha_f * 255))
            out[idx] = (nr, ng, nb, na)
            if na > 128:
                opaque_count += 1
            continue

        out[idx] = (r, g, b, 255)
        opaque_count += 1

    opaque_ratio = opaque_count / n
    if opaque_ratio < 0.10 or opaque_ratio > 0.985:
        print(f"  WARNING: unusual opaque ratio {opaque_ratio:.2%} on {path.name}, keeping conservative tolerance")
        if opaque_ratio < 0.10 and bg_tol > 16.0:
            return mat_image(path, bg_tol=16.0)

    res = Image.new("RGBA", (w, h))
    res.putdata(out)
    res.save(path, format="WEBP", quality=88, method=6)
    return opaque_ratio, path.stat().st_size


def main() -> None:
    word_files = sorted(WORDS_DIR.glob("*.webp"))
    badge_files = sorted(BADGES_DIR.glob("*.webp"))
    all_files = [*word_files, *badge_files]
    print(f"Matting {len(word_files)} word illustrations + {len(badge_files)} stage badges...")

    min_ratio = 1.0
    max_ratio = 0.0
    min_name = ""
    max_name = ""
    total_bytes = 0

    for p in all_files:
        ratio, sz = mat_image(p)
        total_bytes += sz
        if ratio < min_ratio:
            min_ratio, min_name = ratio, p.name
        if ratio > max_ratio:
            max_ratio, max_name = ratio, p.name

    print(
        f"Done! {len(all_files)} RGBA WebP files | Total: {total_bytes/1024:.1f} KB | "
        f"opaque range: {min_ratio:.1%} ({min_name}) .. {max_ratio:.1%} ({max_name})"
    )


if __name__ == "__main__":
    main()
