#!/usr/bin/env python3
"""
Generate the offline US English phonics MP3 audio pack for nb_cvc (一起拼):
- 153 word pronunciations in public/audio/words/<id>.mp3 (en-US-JennyNeural, clear unhurried rate)
- 31 pure phonics phoneme sounds in public/audio/phonemes/<key>.mp3
  using frame-level RMS energy & Zero-Crossing Rate (ZCR) acoustic boundary detection
  + RMS loudness normalization so every phoneme is crisp, audible, and free of carrier bleed!
- Warm bilingual cue / celebration clips in public/audio/cues/<key>.mp3
"""
from __future__ import annotations

import asyncio
import math
import re
import struct
import subprocess
import tempfile
import wave
from pathlib import Path
import edge_tts

ROOT = Path("/home/antigravity/sung1011/nb_cvc")
WORD_BANK_TS = ROOT / "src" / "data" / "wordBank.ts"
OUT_WORDS = ROOT / "public" / "audio" / "words"
OUT_PHONEMES = ROOT / "public" / "audio" / "phonemes"
OUT_CUES = ROOT / "public" / "audio" / "cues"

VOICE_EN = "en-US-JennyNeural"
VOICE_ZH = "zh-CN-XiaoxiaoNeural"
SAMPLE_RATE = 24000

# Direct spoken text for words that benefit from natural lowercase spelling or clear pronunciation
WORD_SPEECH_OVERRIDE = {
    "pete": "Pete",
    "dud": "dud.",
    "tot": "tot.",
    "cod": "cod.",
    "cop": "cop.",
    "cot": "cot.",
    "pad": "pad.",
    "dam": "dam.",
    "ram": "ram.",
    "vane": "vane.",
    "pane": "pane.",
    "mane": "mane.",
    "mope": "mope.",
    "tote": "tote.",
}

# Acoustic extraction strategies for the 31 US English phonemes:
# - "direct": trim silence, optional max_dur soft trim, RMS normalize
# - "before_closure": extract leading vowel strictly before voiceless stop closure dip (at -> /æ/, it -> /ɪ/)
# - "tail_fricative": extract trailing high-ZCR fricative after vowel (off -> /f/, hiss -> /s/, buzz -> /z/)
# - "after_closure": extract burst + fricative strictly after stop closure dip (box -> /ks/)
# - "lead_breathy": extract initial voiceless breathy onset before vowel voicing jump (ha -> /h/), gently stretched
# - "tail_sonorant": extract steady post-vowel low-ZCR sonorant plateau (all -> /l/, hum -> /m/, on -> /n/)
PHONEME_SPECS: dict[str, tuple[str, str, str, dict]] = {
    # Long vowels (pure long sounds)
    "a_long": ("direct", "ay.", "-22%", {"max_dur": 0.44}),
    "e_long": ("direct", "ee.", "-22%", {"max_dur": 0.44}),
    "i_long": ("direct", "eye.", "-22%", {"max_dur": 0.44}),
    "o_long": ("direct", "oh.", "-22%", {"max_dur": 0.44}),
    "u_long_ju": ("direct", "you.", "-22%", {"max_dur": 0.44}),
    "u_long_u": ("direct", "ooh.", "-22%", {"max_dur": 0.44}),

    # Short vowels (pure US English short vowels, cut strictly before any carrier stop closure)
    "a_short": ("before_closure", "at.", "-35%", {"min_dur": 0.20, "max_dur": 0.34}),
    "e_short": ("direct", "eh.", "-25%", {"max_dur": 0.32}),
    "i_short": ("before_closure", "it.", "-35%", {"min_dur": 0.18, "max_dur": 0.28}),
    "o_short": ("direct", "ah.", "-25%", {"max_dur": 0.34}),
    "u_short": ("direct", "uh.", "-25%", {"max_dur": 0.32}),

    # Continuant consonants (extracted via ZCR/RMS envelope transitions)
    "f": ("tail_fricative", "off.", "-50%", {"zcr_thresh": 0.28, "target_rms_db": -19.0}),
    "h": ("lead_breathy", "ha.", "-55%", {"stretch": 0.62, "target_rms_db": -20.0}),
    "l": ("tail_sonorant", "all.", "-40%", {"zcr_max": 0.04, "drop_db": 5.5, "min_dur": 0.20}),
    "m": ("tail_sonorant", "hum.", "-40%", {"zcr_max": 0.035, "drop_db": 8.0, "min_dur": 0.22}),
    "n": ("tail_sonorant", "on.", "-40%", {"zcr_max": 0.035, "drop_db": 7.5, "min_dur": 0.22}),
    "r": ("direct", "err.", "-35%", {"max_dur": 0.32}),
    "s": ("tail_fricative", "hiss.", "-40%", {"zcr_thresh": 0.30, "target_rms_db": -18.5}),
    "v": ("direct", "vuh.", "-20%", {"max_dur": 0.23}),
    "z": ("tail_fricative", "buzz.", "-40%", {"zcr_thresh": 0.24, "target_rms_db": -18.0}),

    # Stop & affricate consonants (crisp light release, short trim so no heavy schwa)
    "b": ("direct", "buh.", "-15%", {"max_dur": 0.23}),
    "c": ("direct", "kuh.", "-15%", {"max_dur": 0.21}),
    "d": ("direct", "duh.", "-15%", {"max_dur": 0.23}),
    "g": ("direct", "guh.", "-15%", {"max_dur": 0.23}),
    "g_soft": ("direct", "juh.", "-15%", {"max_dur": 0.25}),
    "j": ("direct", "juh.", "-15%", {"max_dur": 0.25}),
    "k": ("direct", "kuh.", "-15%", {"max_dur": 0.21}),
    "p": ("direct", "puh.", "-15%", {"max_dur": 0.21}),
    "t": ("direct", "tuh.", "-15%", {"max_dur": 0.21}),
    "w": ("direct", "wuh.", "-15%", {"max_dur": 0.24}),
    "x": ("after_closure", "box.", "-35%", {"target_rms_db": -18.5}),
}

CUES = {
    "praise_1": (VOICE_EN, "Great job!", "-8%"),
    "praise_2": (VOICE_EN, "Awesome!", "-8%"),
    "praise_3": (VOICE_EN, "Super reading!", "-8%"),
    "praise_4": (VOICE_EN, "Magic!", "-8%"),
    "magic_cast": (VOICE_EN, "Magic E!", "-10%"),
    "try_again": (VOICE_EN, "Try again!", "-8%"),
    "round_done": (VOICE_EN, "Yay! Round complete!", "-8%"),
    "rest_break": (VOICE_ZH, "小眼睛看屏幕累啦，先看看远方休息二十秒吧！", "-6%"),
    "daily_done": (VOICE_ZH, "太棒啦！今天的小任务全部完成，送你一枚大印章！", "-6%"),
}


def run_ffmpeg(args: list[str]) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *args], check=True)


def get_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            str(path),
        ],
        text=True,
    ).strip()
    return float(out or 0.0)


async def synth_raw(text: str, voice: str, rate: str, dst: Path) -> None:
    for attempt in range(4):
        try:
            comm = edge_tts.Communicate(text, voice, rate=rate)
            await comm.save(str(dst))
            if dst.exists() and dst.stat().st_size > 256:
                return
        except Exception:
            if attempt == 3:
                raise
            await asyncio.sleep(0.8 * (attempt + 1))


def decode_trimmed_pcm(src: Path, tmp_wav: Path, thresh_db: int = -45) -> list[int]:
    run_ffmpeg(
        [
            "-i",
            str(src),
            "-af",
            (
                f"silenceremove=start_periods=1:start_silence=0.01:start_threshold={thresh_db}dB,"
                f"areverse,"
                f"silenceremove=start_periods=1:start_silence=0.01:start_threshold={thresh_db}dB,"
                f"areverse"
            ),
            "-ar",
            str(SAMPLE_RATE),
            "-ac",
            "1",
            str(tmp_wav),
        ]
    )
    with wave.open(str(tmp_wav), "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    return list(struct.unpack(f"<{len(raw) // 2}h", raw))


def analyze_frames(samples: list[int], win_ms: int = 10) -> list[tuple[float, float, float]]:
    """Return list of (time_s, rms_db, zcr) per 10ms frame."""
    win = int(SAMPLE_RATE * win_ms / 1000)
    frames: list[tuple[float, float, float]] = []
    for i in range(0, len(samples), win):
        chunk = samples[i : i + win]
        if len(chunk) < win // 2:
            continue
        rms = math.sqrt(sum(x * x for x in chunk) / len(chunk)) / 32768.0
        db = 20.0 * math.log10(rms) if rms > 1e-5 else -96.0
        zcr = sum(1 for a, b in zip(chunk, chunk[1:]) if (a >= 0) != (b >= 0)) / len(chunk)
        frames.append((i / SAMPLE_RATE, db, zcr))
    return frames


def write_normalized_mp3(
    samples: list[int],
    dst: Path,
    fade_in_s: float = 0.018,
    fade_out_s: float = 0.042,
    target_rms_db: float = -17.5,
    peak_ceil_db: float = -2.5,
    stretch: float | None = None,
) -> None:
    if not samples:
        raise RuntimeError(f"Empty sample slice for {dst.name}")

    # Apply smooth linear fade-in/out directly in PCM to guarantee click-free edges
    n = len(samples)
    fi = min(int(fade_in_s * SAMPLE_RATE), n // 3)
    fo = min(int(fade_out_s * SAMPLE_RATE), n // 2)
    shaped = [float(x) for x in samples]
    for i in range(fi):
        shaped[i] *= i / max(1, fi)
    for i in range(fo):
        shaped[n - 1 - i] *= i / max(1, fo)

    # Compute RMS and peak, then apply gentle gain toward target_rms_db without exceeding peak_ceil_db
    rms = math.sqrt(sum(x * x for x in shaped) / n) / 32768.0
    peak = max(abs(x) for x in shaped) / 32768.0
    if rms > 1e-5 and peak > 1e-5:
        target_rms = 10 ** (target_rms_db / 20.0)
        peak_ceil = 10 ** (peak_ceil_db / 20.0)
        gain = min(target_rms / rms, peak_ceil / peak, 14.0)
        shaped = [max(-32767.0, min(32767.0, x * gain)) for x in shaped]

    pcm = [int(round(x)) for x in shaped]
    tmp_wav = dst.with_suffix(".norm.wav")
    with wave.open(str(tmp_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(struct.pack(f"<{len(pcm)}h", *pcm))

    af = ["apad=pad_dur=0.02"]
    if stretch is not None:
        af.insert(0, f"atempo={stretch:.2f}")

    run_ffmpeg(
        [
            "-i",
            str(tmp_wav),
            "-af",
            ",".join(af),
            "-codec:a",
            "libmp3lame",
            "-b:a",
            "48k",
            str(dst),
        ]
    )
    tmp_wav.unlink(missing_ok=True)


def extract_phoneme(src: Path, dst: Path, mode: str, opts: dict) -> None:
    tmp_wav = dst.with_suffix(".trim.wav")
    samples = decode_trimmed_pcm(src, tmp_wav)
    tmp_wav.unlink(missing_ok=True)
    dur = len(samples) / SAMPLE_RATE
    frames = analyze_frames(samples, win_ms=10)
    peak_db = max((f[1] for f in frames), default=-20.0)
    peak_idx = max(range(len(frames)), key=lambda i: frames[i][1]) if frames else 0

    s0 = 0.0
    s1 = dur

    if mode == "direct":
        max_dur = opts.get("max_dur")
        if max_dur is not None:
            s1 = min(dur, float(max_dur))

    elif mode == "before_closure":
        # Find stop closure dip after vowel peak (energy drops >20dB below peak)
        cut = dur
        for t, db, _zcr in frames[peak_idx + 2 :]:
            if db < peak_db - 20.0:
                cut = t
                break
        min_d = float(opts.get("min_dur", 0.18))
        max_d = float(opts.get("max_dur", 0.34))
        s0 = 0.0
        s1 = max(min_d, min(max_d, cut))

    elif mode == "tail_fricative":
        # Find first sustained high-ZCR frame after vowel peak (pure fricative onset)
        z_thresh = float(opts.get("zcr_thresh", 0.28))
        start_t = max(0.0, dur - 0.24)
        for i in range(peak_idx + 2, len(frames) - 1):
            t, _db, zcr = frames[i]
            if zcr >= z_thresh and frames[i + 1][2] >= z_thresh * 0.85:
                start_t = t + 0.01
                break
        s0 = min(start_t, max(0.0, dur - 0.16))
        s1 = dur

    elif mode == "after_closure":
        # Find voiceless stop closure dip (<-45dB) after vowel peak, then start at the release burst!
        in_dip = False
        burst_t = max(0.0, dur - 0.26)
        for t, db, _zcr in frames[peak_idx + 2 :]:
            if not in_dip and db < -45.0:
                in_dip = True
            elif in_dip and db > -44.0:
                burst_t = max(0.0, t - 0.005)
                break
        s0 = min(burst_t, max(0.0, dur - 0.18))
        s1 = dur

    elif mode == "lead_breathy":
        # Extract initial breathy unvoiced /h/ strictly before the voiced vowel jump
        end_t = 0.09
        for t, db, zcr in frames:
            if t >= 0.04 and (db > -28.0 or zcr < 0.09):
                end_t = max(0.06, t - 0.005)
                break
        s0 = 0.0
        s1 = min(dur, end_t)

    elif mode == "tail_sonorant":
        # Find steady post-vowel low-ZCR sonorant plateau (e.g. /l/, /m/, /n/)
        z_max = float(opts.get("zcr_max", 0.035))
        drop_db = float(opts.get("drop_db", 7.0))
        min_d = float(opts.get("min_dur", 0.20))
        start_t = max(0.0, dur - min_d)
        for i in range(peak_idx + 4, len(frames) - 2):
            t, db, zcr = frames[i]
            if (
                db <= peak_db - drop_db
                and zcr <= z_max
                and frames[i + 1][2] <= z_max
                and dur - t >= 0.16
            ):
                start_t = t
                break
        s0 = min(start_t, max(0.0, dur - min_d))
        s1 = dur

    i0 = max(0, min(len(samples) - 1, int(s0 * SAMPLE_RATE)))
    i1 = max(i0 + int(0.05 * SAMPLE_RATE), min(len(samples), int(s1 * SAMPLE_RATE)))
    sliced = samples[i0:i1]
    write_normalized_mp3(
        sliced,
        dst,
        fade_in_s=0.012 if mode in ("direct", "before_closure", "after_closure") else 0.022,
        fade_out_s=0.038 if mode != "lead_breathy" else 0.020,
        target_rms_db=float(opts.get("target_rms_db", -17.5)),
        stretch=opts.get("stretch"),
    )


def trim_clean_mp3(src: Path, dst: Path) -> None:
    af = [
        "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB",
        "areverse",
        "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB",
        "areverse",
        "apad=pad_dur=0.03",
    ]
    run_ffmpeg(["-i", str(src), "-af", ",".join(af), "-ar", str(SAMPLE_RATE), "-ac", "1", "-codec:a", "libmp3lame", "-b:a", "48k", str(dst)])


def inspect_mp3_stats(path: Path) -> tuple[float, float, float, float]:
    with tempfile.TemporaryDirectory() as td:
        wav = Path(td) / "chk.wav"
        run_ffmpeg(["-i", str(path), "-ar", str(SAMPLE_RATE), "-ac", "1", str(wav)])
        with wave.open(str(wav), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
            samples = struct.unpack(f"<{len(raw) // 2}h", raw)
    dur = len(samples) / SAMPLE_RATE
    peak = max(abs(x) for x in samples) / 32768.0 if samples else 0.0
    rms = math.sqrt(sum(x * x for x in samples) / len(samples)) / 32768.0 if samples else 0.0
    peak_db = 20 * math.log10(peak) if peak > 1e-6 else -99.0
    rms_db = 20 * math.log10(rms) if rms > 1e-6 else -99.0
    zcr = sum(1 for a, b in zip(samples, samples[1:]) if (a >= 0) != (b >= 0)) / max(1, len(samples))
    return dur, peak_db, rms_db, zcr


SENTENCES_TS = ROOT / "src" / "data" / "decodableSentences.ts"
OUT_SENTENCES = ROOT / "public" / "audio" / "sentences"


async def main() -> None:
    OUT_WORDS.mkdir(parents=True, exist_ok=True)
    OUT_PHONEMES.mkdir(parents=True, exist_ok=True)
    OUT_CUES.mkdir(parents=True, exist_ok=True)
    OUT_SENTENCES.mkdir(parents=True, exist_ok=True)

    src = WORD_BANK_TS.read_text(encoding="utf-8")
    words = [m.lower() for m in re.findall(r"word:\s*'([A-Za-z]+)'", src)]
    print(f"Found {len(words)} words in wordBank.ts")

    sent_src = SENTENCES_TS.read_text(encoding="utf-8") if SENTENCES_TS.exists() else ""
    sentences = re.findall(r"id:\s*'([^']+)'[\s\S]*?en:\s*'([^']+)'", sent_src)
    print(f"Found {len(sentences)} decodable sentences in decodableSentences.ts")

    sem = asyncio.Semaphore(6)

    with tempfile.TemporaryDirectory() as tmpdir:
        tmp = Path(tmpdir)

        async def gen_word(wid: str) -> None:
            dst = OUT_WORDS / f"{wid}.mp3"
            if dst.exists() and dst.stat().st_size > 800:
                return
            async with sem:
                raw = tmp / f"w_{wid}.mp3"
                spoken = WORD_SPEECH_OVERRIDE.get(wid, f"{wid}.")
                await synth_raw(spoken, VOICE_EN, "-12%", raw)
                trim_clean_mp3(raw, dst)

        async def gen_phoneme(key: str) -> None:
            dst = OUT_PHONEMES / f"{key}.mp3"
            if dst.exists() and dst.stat().st_size > 800:
                return
            mode, text, rate, opts = PHONEME_SPECS[key]
            async with sem:
                raw = tmp / f"p_{key}.mp3"
                await synth_raw(text, VOICE_EN, rate, raw)
                extract_phoneme(raw, dst, mode, opts)

        async def gen_cue(key: str) -> None:
            dst = OUT_CUES / f"{key}.mp3"
            if dst.exists() and dst.stat().st_size > 800:
                return
            voice, text, rate = CUES[key]
            async with sem:
                raw = tmp / f"c_{key}.mp3"
                await synth_raw(text, voice, rate, raw)
                trim_clean_mp3(raw, dst)

        async def gen_sentence(sid: str, en_text: str) -> None:
            dst = OUT_SENTENCES / f"{sid}.mp3"
            if dst.exists() and dst.stat().st_size > 1200:
                return
            async with sem:
                raw = tmp / f"s_{sid}.mp3"
                await synth_raw(en_text, VOICE_EN, "-14%", raw)
                trim_clean_mp3(raw, dst)

        await asyncio.gather(*(gen_word(w) for w in words))
        await asyncio.gather(*(gen_phoneme(k) for k in PHONEME_SPECS))
        await asyncio.gather(*(gen_cue(k) for k in CUES))
        await asyncio.gather(*(gen_sentence(sid, en) for sid, en in sentences))

    # Quantitative acoustic audit on all generated audio
    word_files = sorted(OUT_WORDS.glob("*.mp3"))
    phon_files = sorted(OUT_PHONEMES.glob("*.mp3"))
    cue_files = sorted(OUT_CUES.glob("*.mp3"))
    sent_files = sorted(OUT_SENTENCES.glob("*.mp3"))
    total_kb = sum(p.stat().st_size for p in [*word_files, *phon_files, *cue_files, *sent_files]) / 1024
    print(
        f"Audio pack: {len(word_files)} words, {len(phon_files)} phonemes, "
        f"{len(cue_files)} cues, {len(sent_files)} sentences | Total: {total_kb:.1f} KB"
    )

    bad: list[str] = []
    for pf in phon_files:
        dur, peak_db, rms_db, zcr = inspect_mp3_stats(pf)
        if dur < 0.12 or rms_db < -26.0 or peak_db < -12.0 or pf.stat().st_size < 600:
            bad.append(f"phoneme/{pf.stem}(dur={dur:.2f}s,rms={rms_db:.1f}dB)")
    for sf in sent_files:
        dur, peak_db, rms_db, _zcr = inspect_mp3_stats(sf)
        if dur < 0.6 or rms_db < -28.0 or peak_db < -12.0 or sf.stat().st_size < 1200:
            bad.append(f"sentence/{sf.stem}(dur={dur:.2f}s,rms={rms_db:.1f}dB)")
    if bad:
        raise RuntimeError(f"Acoustic QA failed: {bad}")
    print("All phonemes and decodable sentence audio clips passed acoustic QA!")


if __name__ == "__main__":
    asyncio.run(main())
