#!/usr/bin/env python3
"""
nb_cvc (一起拼) Automated Project & Asset Doctor (`npm run doctor`)
Verifies:
1. Acoustic health of ALL 231 offline MP3 clips (153 words + 31 phonemes + 38 sentences + 9 cues):
   - existence, non-empty size, valid duration range, audible RMS (zero silent files), zero clipping, zero orphans
2. Visual/alpha integrity of ALL 161 RGBA WebP stickers (153 word illustrations + 8 badges):
   - existence, RGBA mode, exact dimensions, transparent outer corners (zero residual cream square), sane foreground ratio, zero orphans
3. Data, PWA & same-origin isolation consistency:
   - package.json == package-lock.json == public/versions.json[0].version
   - manifest.webmanifest start_url & scope == /nb_cvc/
   - sw.js MEDIA_CACHE == offlineAudioCache.ts MEDIA_CACHE & all cache names scoped to nbCvc
   - decodableSentences.ts targetWordIds all exist in wordBank.ts
   - playKind.ts preserves strictly 4 progressive steps (blend, magic, spell, read)
"""
from __future__ import annotations

import concurrent.futures
import json
import math
import re
import struct
import subprocess
import sys
import tempfile
import wave
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SAMPLE_RATE = 24000


def parse_word_ids() -> list[str]:
    src = (ROOT / "src" / "data" / "wordBank.ts").read_text(encoding="utf-8")
    return [m.lower() for m in re.findall(r"word:\s*'([A-Za-z]+)'", src)]


def parse_phoneme_keys() -> list[str]:
    src = (ROOT / "src" / "data" / "phonemes.ts").read_text(encoding="utf-8")
    m = re.search(r"PHONEMES\s*:\s*Record<[^>]+>\s*=\s*\{([\s\S]*?)\n\}", src)
    if not m:
        raise RuntimeError("Could not parse PHONEMES map in src/data/phonemes.ts")
    return re.findall(r"^\s*([a-z0-9_]+)\s*:\s*\{", m.group(1), flags=re.MULTILINE)


def parse_sentences() -> list[tuple[str, list[str]]]:
    src = (ROOT / "src" / "data" / "decodableSentences.ts").read_text(encoding="utf-8")
    out: list[tuple[str, list[str]]] = []
    for block in re.finditer(
        r"id:\s*'([^']+)'[\s\S]*?targetWordIds:\s*\[([^\]]*)\]", src
    ):
        sid = block.group(1)
        tids = re.findall(r"'([^']+)'", block.group(2))
        out.append((sid, tids))
    return out


def analyze_mp3(args: tuple[str, Path, float, float, float, int]) -> list[str]:
    label, path, min_dur, max_dur, min_rms, min_bytes = args
    errs: list[str] = []
    if not path.exists():
        return [f"MISSING audio: {label} ({path.relative_to(ROOT)})"]
    sz = path.stat().st_size
    if sz < min_bytes:
        return [f"SMALL audio: {label} ({sz}B < {min_bytes}B)"]
    try:
        with tempfile.TemporaryDirectory() as td:
            wav = Path(td) / "a.wav"
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-loglevel",
                    "error",
                    "-i",
                    str(path),
                    "-ar",
                    str(SAMPLE_RATE),
                    "-ac",
                    "1",
                    str(wav),
                ],
                check=True,
            )
            with wave.open(str(wav), "rb") as wf:
                raw = wf.readframes(wf.getnframes())
            samples = struct.unpack(f"<{len(raw) // 2}h", raw)
    except Exception as exc:
        return [f"DECODE error on {label}: {exc}"]

    if not samples:
        return [f"EMPTY PCM on {label}"]
    dur = len(samples) / SAMPLE_RATE
    peak = max(abs(x) for x in samples) / 32768.0
    rms = math.sqrt(sum(x * x for x in samples) / len(samples)) / 32768.0
    peak_db = 20.0 * math.log10(peak) if peak > 1e-6 else -99.0
    rms_db = 20.0 * math.log10(rms) if rms > 1e-6 else -99.0

    if not (min_dur <= dur <= max_dur):
        errs.append(f"DURATION out of range on {label}: {dur:.2f}s (expected {min_dur}..{max_dur}s)")
    if rms_db < min_rms:
        errs.append(f"TOO QUIET/SILENT on {label}: rms={rms_db:.1f}dB (< {min_rms}dB)")
    if peak_db > -0.05:
        errs.append(f"CLIPPING risk on {label}: peak={peak_db:.2f}dB")
    return errs


def check_webp(args: tuple[str, Path, tuple[int, int]]) -> list[str]:
    label, path, expected_size = args
    if not path.exists():
        return [f"MISSING art: {label} ({path.relative_to(ROOT)})"]
    if path.stat().st_size < 500:
        return [f"SMALL art: {label} ({path.stat().st_size}B)"]
    try:
        im = Image.open(path)
        w, h = im.size
        mode = im.mode
        rgba = im.convert("RGBA")
    except Exception as exc:
        return [f"CORRUPT art: {label}: {exc}"]

    errs: list[str] = []
    if (w, h) != expected_size:
        errs.append(f"SIZE mismatch on {label}: {w}x{h} != {expected_size[0]}x{expected_size[1]}")
    if mode != "RGBA":
        errs.append(f"NOT RGBA on {label}: mode={mode}")

    corners = [
        rgba.getpixel((0, 0))[3],
        rgba.getpixel((w - 1, 0))[3],
        rgba.getpixel((0, h - 1))[3],
        rgba.getpixel((w - 1, h - 1))[3],
    ]
    if any(a > 16 for a in corners):
        errs.append(f"OPAQUE CORNER (residual background box) on {label}: corner alphas={corners}")

    alpha_band = rgba.getchannel("A")
    hist = alpha_band.histogram()
    opaque = sum(hist[129:])
    ratio = opaque / (w * h)
    if not (0.07 <= ratio <= 0.92):
        errs.append(f"ABNORMAL opaque ratio on {label}: {ratio:.1%}")
    return errs


def main() -> int:
    errors: list[str] = []

    word_ids = parse_word_ids()
    word_set = set(word_ids)
    phoneme_keys = parse_phoneme_keys()
    sentences = parse_sentences()
    cue_keys = [
        "praise_1",
        "praise_2",
        "praise_3",
        "praise_4",
        "magic_cast",
        "try_again",
        "round_done",
        "rest_break",
        "daily_done",
    ]

    # 1. Data & config consistency
    if len(word_ids) != 153 or len(word_set) != 153:
        errors.append(f"Expected 153 unique words, found {len(word_ids)} ({len(word_set)} unique)")
    if len(phoneme_keys) != 31:
        errors.append(f"Expected 31 phonemes, found {len(phoneme_keys)}")
    if len(sentences) < 30:
        errors.append(f"Expected >= 30 decodable sentences, found {len(sentences)}")

    for sid, tids in sentences:
        if not tids:
            errors.append(f"Sentence {sid} has empty targetWordIds")
        for tid in tids:
            if tid not in word_set:
                errors.append(f"Sentence {sid} references unknown wordId '{tid}'")

    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    lock = json.loads((ROOT / "package-lock.json").read_text(encoding="utf-8"))
    versions = json.loads((ROOT / "public" / "versions.json").read_text(encoding="utf-8"))
    manifest = json.loads((ROOT / "public" / "manifest.webmanifest").read_text(encoding="utf-8"))

    if lock.get("version") != pkg.get("version"):
        errors.append(f"package-lock.json version ({lock.get('version')}) != package.json ({pkg.get('version')})")
    if versions[0].get("version") != pkg.get("version"):
        errors.append(f"versions.json[0] ({versions[0].get('version')}) != package.json ({pkg.get('version')})")
    if manifest.get("start_url") != "/nb_cvc/" or manifest.get("scope") != "/nb_cvc/":
        errors.append(f"manifest.webmanifest scope/start_url drift: {manifest.get('start_url')} / {manifest.get('scope')}")

    sw_src = (ROOT / "public" / "sw.js").read_text(encoding="utf-8")
    cache_ts = (ROOT / "src" / "logic" / "offlineAudioCache.ts").read_text(encoding="utf-8")
    sw_media = re.search(r"MEDIA_CACHE\s*=\s*'([^']+)'", sw_src)
    sw_static = re.search(r"STATIC_CACHE\s*=\s*'([^']+)'", sw_src)
    ts_media = re.search(r"MEDIA_CACHE\s*=\s*'([^']+)'", cache_ts)
    if not sw_media or not ts_media or sw_media.group(1) != ts_media.group(1):
        errors.append(f"MEDIA_CACHE mismatch: sw.js={sw_media.group(1) if sw_media else None} vs offlineAudioCache.ts={ts_media.group(1) if ts_media else None}")
    if not sw_static or "nbCvc" not in sw_static.group(1) or (sw_media and "nbCvc" not in sw_media.group(1)):
        errors.append("Service Worker cache names must stay scoped with 'nbCvc'")

    play_kind_src = (ROOT / "src" / "logic" / "playKind.ts").read_text(encoding="utf-8")
    m_pk = re.search(r"export type PlayKind\s*=\s*([^\n]+)", play_kind_src)
    pk_vals = re.findall(r"'([a-z]+)'", m_pk.group(1)) if m_pk else []
    if pk_vals != ["blend", "magic", "spell", "read"]:
        errors.append(f"PlayKind redline violation: expected ['blend','magic','spell','read'], got {pk_vals}")

    # 2. Parallel audio acoustic audit
    audio_jobs: list[tuple[str, Path, float, float, float, int]] = []
    for wid in word_ids:
        audio_jobs.append((f"word/{wid}", ROOT / "public/audio/words" / f"{wid}.mp3", 0.22, 2.2, -28.0, 500))
    for pk in phoneme_keys:
        audio_jobs.append((f"phoneme/{pk}", ROOT / "public/audio/phonemes" / f"{pk}.mp3", 0.12, 0.70, -25.0, 600))
    for sid, _ in sentences:
        audio_jobs.append((f"sentence/{sid}", ROOT / "public/audio/sentences" / f"{sid}.mp3", 0.60, 5.2, -28.0, 1200))
    for ck in cue_keys:
        audio_jobs.append((f"cue/{ck}", ROOT / "public/audio/cues" / f"{ck}.mp3", 0.30, 6.5, -28.0, 600))

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for res in pool.map(analyze_mp3, audio_jobs):
            errors.extend(res)

    # Orphan audio checks
    for folder, expected_names in [
        (ROOT / "public/audio/words", set(word_ids)),
        (ROOT / "public/audio/phonemes", set(phoneme_keys)),
        (ROOT / "public/audio/sentences", {sid for sid, _ in sentences}),
        (ROOT / "public/audio/cues", set(cue_keys)),
    ]:
        disk_names = {p.stem for p in folder.glob("*.mp3")}
        extra = sorted(disk_names - expected_names)
        if extra:
            errors.append(f"ORPHAN audio in {folder.relative_to(ROOT)}: {extra}")

    # 3. Parallel WebP transparent sticker audit
    art_jobs: list[tuple[str, Path, tuple[int, int]]] = []
    for wid in word_ids:
        art_jobs.append((f"art/words/{wid}", ROOT / "public/art/words" / f"{wid}.webp", (320, 320)))
    badge_names = [*(f"stage_{i}" for i in range(1, 8)), "master"]
    for b in badge_names:
        art_jobs.append((f"art/badges/{b}", ROOT / "public/art/badges" / f"{b}.webp", (280, 280)))

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        for res in pool.map(check_webp, art_jobs):
            errors.extend(res)

    disk_art = {p.stem for p in (ROOT / "public/art/words").glob("*.webp")}
    extra_art = sorted(disk_art - word_set)
    if extra_art:
        errors.append(f"ORPHAN word art: {extra_art}")

    if errors:
        print(f"❌ nb_cvc doctor FAILED with {len(errors)} issue(s):")
        for e in errors[:40]:
            print(f"  - {e}")
        return 1

    print(
        f"✅ nb_cvc doctor PASSED (v{pkg['version']}): "
        f"{len(word_ids)} words, {len(phoneme_keys)} phonemes, {len(sentences)} sentences, "
        f"{len(cue_keys)} cues (231 MP3s) + {len(art_jobs)} RGBA WebP stickers, "
        f"SW caches ({sw_static.group(1)} / {sw_media.group(1)}), 4-step redline OK!"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
