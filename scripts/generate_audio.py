#!/usr/bin/env python3
"""
Generate the offline US English phonics MP3 audio pack for nb_cvc (一起拼):
- 153 word pronunciations in public/audio/words/<id>.mp3 (en-US-JennyNeural, clear unhurried rate)
- 31 pure phonics phoneme sounds in public/audio/phonemes/<key>.mp3
  (carefully crafted carrier words / clean phonetic cues + ffmpeg silence trim & crisp stop shaping
   so consonants never spell out letter names and vowels match authentic American English phonics!)
- Warm bilingual cue / celebration clips in public/audio/cues/<key>.mp3
"""
import asyncio
import os
import re
import subprocess
import tempfile
from pathlib import Path
import edge_tts

ROOT = Path("/home/antigravity/sung1011/nb_cvc")
WORD_BANK_TS = ROOT / "src" / "data" / "wordBank.ts"
OUT_WORDS = ROOT / "public" / "audio" / "words"
OUT_PHONEMES = ROOT / "public" / "audio" / "phonemes"
OUT_CUES = ROOT / "public" / "audio" / "cues"

VOICE_EN = "en-US-JennyNeural"
VOICE_ZH = "zh-CN-XiaoxiaoNeural"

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

# Phonics phoneme generation specs:
# mode = "direct": synthesize clean phonetic cue, trim silence, optional max_dur fade-out for stops
# mode = "slice_start" / "slice_end" / "slice_mid": synthesize a slow clear real English word with
#   en-US-JennyNeural and extract the exact clean pure phoneme segment (warm neural timbre, zero letter-name risk!)
PHONEME_SPECS = {
    # Long vowels (exact letter names / pure long sounds — neural TTS reads these cleanly)
    "a_long": ("direct", "ay.", "-22%", None),
    "e_long": ("direct", "ee.", "-22%", None),
    "i_long": ("direct", "eye.", "-22%", None),
    "o_long": ("direct", "oh.", "-22%", None),
    "u_long_ju": ("direct", "you.", "-22%", None),
    "u_long_u": ("direct", "ooh.", "-22%", None),

    # Short vowels (pure American English short vowel sounds)
    # Using slow carrier words with voiceless/clean boundaries or clear phonetic cues
    "a_short": ("slice_mid", "at.", "-35%", (0.00, 0.28)),      # pure /æ/ from "at" before /t/ closure
    "e_short": ("direct", "eh.", "-25%", 0.34),                 # pure /ɛ/
    "i_short": ("slice_mid", "it.", "-35%", (0.00, 0.24)),      # pure /ɪ/ from "it" before /t/ closure
    "o_short": ("direct", "ah.", "-25%", 0.38),                 # pure /ɑː/
    "u_short": ("direct", "uh.", "-25%", 0.34),                 # pure /ʌ/

    # Continuant consonants (extracted cleanly from real words so TTS NEVER spells "eff / ess / em")
    "f": ("slice_mid", "off.", "-40%", (0.20, 0.52)),           # pure /f/ hiss from "off"
    "h": ("slice_mid", "ha.", "-40%", (0.00, 0.16)),            # pure breathy /h/
    "l": ("slice_mid", "all.", "-40%", (0.22, 0.52)),           # pure /l/
    "m": ("direct", "hmm.", "-30%", 0.38),                      # warm closed-lip /m/ (trimmed after slight onset)
    "n": ("slice_mid", "on.", "-40%", (0.24, 0.56)),            # pure /n/
    "r": ("slice_mid", "run.", "-40%", (0.00, 0.22)),           # pure /r/ onset
    "s": ("slice_mid", "hiss.", "-40%", (0.20, 0.54)),          # pure snake /s/
    "v": ("slice_mid", "of.", "-40%", (0.20, 0.50)),            # pure voiced /v/
    "z": ("slice_mid", "buzz.", "-40%", (0.22, 0.54)),          # pure bee /z/

    # Stop & affricate consonants (crisp light release, short trim so no heavy "buuuuh" schwa)
    "b": ("direct", "buh.", "-15%", 0.24),
    "c": ("direct", "kuh.", "-15%", 0.22),
    "d": ("direct", "duh.", "-15%", 0.24),
    "g": ("direct", "guh.", "-15%", 0.24),
    "g_soft": ("direct", "juh.", "-15%", 0.26),
    "j": ("direct", "juh.", "-15%", 0.26),
    "k": ("direct", "kuh.", "-15%", 0.22),
    "p": ("direct", "puh.", "-15%", 0.22),
    "t": ("direct", "tuh.", "-15%", 0.22),
    "w": ("direct", "wuh.", "-15%", 0.25),
    "x": ("slice_mid", "box.", "-35%", (0.24, 0.58)),           # pure /ks/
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
    subprocess.run(
        ["ffmpeg", "-y", "-loglevel", "error", *args],
        check=True,
    )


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


def trim_clean_mp3(src: Path, dst: Path, max_dur: float | None = None, fade_out: float = 0.04) -> None:
    # Remove leading & trailing silence aggressively, normalize loudness, encode compact crisp 48k mono MP3
    af = [
        "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB",
        "areverse",
        "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-42dB",
        "areverse",
        "apad=pad_dur=0.03",
    ]
    tmp_trim = dst.with_suffix(".trim.wav")
    run_ffmpeg(["-i", str(src), "-af", ",".join(af), "-ar", "24000", "-ac", "1", str(tmp_trim)])
    dur = get_duration(tmp_trim)
    if max_dur is not None and dur > max_dur:
        st = max(0.0, max_dur - fade_out)
        run_ffmpeg([
            "-i", str(tmp_trim),
            "-t", f"{max_dur:.3f}",
            "-af", f"afade=t=out:st={st:.3f}:d={fade_out:.3f}",
            "-codec:a", "libmp3lame", "-b:a", "48k",
            str(dst),
        ])
    else:
        run_ffmpeg([
            "-i", str(tmp_trim),
            "-codec:a", "libmp3lame", "-b:a", "48k",
            str(dst),
        ])
    tmp_trim.unlink(missing_ok=True)


def slice_phoneme_mp3(src: Path, dst: Path, start_s: float, end_s: float) -> None:
    # First trim silence so start_s / end_s are relative to actual speech onset!
    tmp_trim = dst.with_suffix(".trim.wav")
    run_ffmpeg([
        "-i", str(src),
        "-af", "silenceremove=start_periods=1:start_silence=0.01:start_threshold=-42dB,areverse,silenceremove=start_periods=1:start_silence=0.01:start_threshold=-42dB,areverse",
        "-ar", "24000", "-ac", "1",
        str(tmp_trim),
    ])
    dur = get_duration(tmp_trim)
    s0 = min(start_s, max(0.0, dur - 0.14))
    s1 = min(end_s, dur)
    if s1 - s0 < 0.12:
        s0 = max(0.0, dur - 0.18)
        s1 = dur
    seg_dur = s1 - s0
    fade_in = min(0.025, seg_dur * 0.2)
    fade_out = min(0.045, seg_dur * 0.3)
    run_ffmpeg([
        "-i", str(tmp_trim),
        "-ss", f"{s0:.3f}",
        "-t", f"{seg_dur:.3f}",
        "-af", f"afade=t=in:st=0:d={fade_in:.3f},afade=t=out:st={max(0.0, seg_dur - fade_out):.3f}:d={fade_out:.3f},dynaudnorm=f=75:g=5",
        "-codec:a", "libmp3lame", "-b:a", "48k",
        str(dst),
    ])
    tmp_trim.unlink(missing_ok=True)


async def main() -> None:
    OUT_WORDS.mkdir(parents=True, exist_ok=True)
    OUT_PHONEMES.mkdir(parents=True, exist_ok=True)
    OUT_CUES.mkdir(parents=True, exist_ok=True)

    src = WORD_BANK_TS.read_text(encoding="utf-8")
    words = [m.lower() for m in re.findall(r"word:\s*'([A-Za-z]+)'", src)]
    print(f"Found {len(words)} words in wordBank.ts")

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
            mode, text, rate, param = PHONEME_SPECS[key]
            async with sem:
                raw = tmp / f"p_{key}.mp3"
                await synth_raw(text, VOICE_EN, rate, raw)
                if mode == "direct":
                    trim_clean_mp3(raw, dst, max_dur=param)
                else:
                    s0, s1 = param
                    slice_phoneme_mp3(raw, dst, s0, s1)

        async def gen_cue(key: str) -> None:
            dst = OUT_CUES / f"{key}.mp3"
            voice, text, rate = CUES[key]
            async with sem:
                raw = tmp / f"c_{key}.mp3"
                await synth_raw(text, voice, rate, raw)
                trim_clean_mp3(raw, dst)

        await asyncio.gather(*(gen_word(w) for w in words))
        await asyncio.gather(*(gen_phoneme(k) for k in PHONEME_SPECS))
        await asyncio.gather(*(gen_cue(k) for k in CUES))

    # Audit every generated file
    word_files = sorted(OUT_WORDS.glob("*.mp3"))
    phon_files = sorted(OUT_PHONEMES.glob("*.mp3"))
    cue_files = sorted(OUT_CUES.glob("*.mp3"))
    total_kb = sum(p.stat().st_size for p in [*word_files, *phon_files, *cue_files]) / 1024
    bad = [p.name for p in [*word_files, *phon_files, *cue_files] if p.stat().st_size < 400 or get_duration(p) < 0.08]
    print(f"Generated: {len(word_files)} words, {len(phon_files)} phonemes, {len(cue_files)} cues | Total: {total_kb:.1f} KB")
    if bad:
        raise RuntimeError(f"Invalid audio clips detected: {bad}")
    for pf in phon_files:
        print(f"  phoneme {pf.stem:10s}: {get_duration(pf):.2f}s ({pf.stat().st_size} B)")


if __name__ == "__main__":
    asyncio.run(main())
