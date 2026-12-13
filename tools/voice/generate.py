import argparse
import json
import re
import subprocess
import tarfile
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
CACHE = ROOT / ".cache"
OUTPUT = REPO / "public" / "assets" / "voice"
KOKORO_RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0"
PIPER_RELEASE = "https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models"
LANGUAGE_FLAG = re.compile(r"\([a-z\-]+\)")
TRIM_SILENCE = "silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse"


def download(url, target):
    if target.exists():
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    with urllib.request.urlopen(url) as response, open(target.with_suffix(".part"), "wb") as handle:
        while chunk := response.read(1 << 20):
            handle.write(chunk)
    target.with_suffix(".part").rename(target)
    return target


def kokoro_model():
    from kokoro_onnx import Kokoro

    model = download(f"{KOKORO_RELEASE}/kokoro-v1.0.onnx", CACHE / "kokoro-v1.0.onnx")
    voices = download(f"{KOKORO_RELEASE}/voices-v1.0.bin", CACHE / "voices-v1.0.bin")
    return Kokoro(str(model), str(voices))


def piper_model(name):
    from piper_tts import PiperVoice

    folder = CACHE / f"vits-piper-{name}"
    if not folder.exists():
        archive = download(f"{PIPER_RELEASE}/vits-piper-{name}.tar.bz2", CACHE / f"vits-piper-{name}.tar.bz2")
        with tarfile.open(archive) as tar:
            tar.extractall(CACHE, filter="data")
        archive.unlink()
    return PiperVoice.load(str(folder / f"{name}.onnx"))


def segments(text, lexicon):
    if not lexicon:
        return [(False, text)]
    words = "|".join(re.escape(word) for word in sorted(lexicon, key=len, reverse=True))
    pattern = re.compile(r"(?<![\w'])(" + words + r")(?![\w'])")
    parts, last = [], 0
    for match in pattern.finditer(text):
        if match.start() > last:
            parts.append((False, text[last:match.start()]))
        parts.append((True, lexicon[match.group(1)]))
        last = match.end()
    if last < len(text):
        parts.append((False, text[last:]))
    return parts


def kokoro_audio(kokoro, config, text, lexicon):
    from phonemizer import phonemize

    chunks = []
    for is_lexicon, part in segments(text, lexicon):
        if is_lexicon:
            chunks.append(part)
        elif part.strip():
            raw = phonemize(part, config["espeak"], preserve_punctuation=True, with_stress=True)
            if LANGUAGE_FLAG.search(raw):
                print(f"  warning: espeak switched language in '{part.strip()}', add it to the lexicon")
            chunks.append(" " + LANGUAGE_FLAG.sub("", raw).strip() + " ")
        else:
            chunks.append(" ")
    phonemes = re.sub(r" ([.,!?])", r"\1", re.sub(r"\s+", " ", "".join(chunks)).strip())
    phonemes = "".join(symbol for symbol in phonemes if symbol in kokoro.tokenizer.vocab)
    samples, rate = kokoro.create(phonemes, voice=config["voice"], speed=config.get("speed", 1.0), is_phonemes=True)
    return samples, rate


def piper_audio(voice, text, lexicon):
    phonemes = []
    for is_lexicon, part in segments(text, lexicon):
        if is_lexicon:
            phonemes += list(part)
        elif part.strip():
            if phonemes and part[:1].isspace():
                phonemes.append(" ")
            for sentence in voice.phonemize(part.strip()):
                phonemes += sentence
            if part[-1:].isspace():
                phonemes.append(" ")
        else:
            phonemes.append(" ")
    known = [symbol for symbol in phonemes if symbol in voice.config.phoneme_id_map]
    if len(known) != len(phonemes):
        print(f"  warning: unknown Piper phonemes {sorted(set(phonemes) - set(known))}")
    return voice.phoneme_ids_to_audio(voice.phonemes_to_ids(known)), voice.config.sample_rate


def write_mp3(samples, rate, target):
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as folder:
        wav = Path(folder) / "clip.wav"
        sf.write(wav, np.asarray(samples, dtype=np.float32), rate)
        subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(wav), "-af", TRIM_SILENCE, "-ac", "1", "-b:a", "96k", str(target)], check=True)


def main():
    parser = argparse.ArgumentParser(description="Generate Spark voice callouts from tools/voice/phrases.json")
    parser.add_argument("--lang", action="append", help="Only these languages, for example --lang it --lang en")
    parser.add_argument("--key", action="append", help="Only these alert keys")
    args = parser.parse_args()

    data = json.loads((ROOT / "phrases.json").read_text(encoding="utf-8"))
    kokoro = None
    for lang, config in data["voices"].items():
        if args.lang and lang not in args.lang:
            continue
        lexicon = data["lexicon"].get(lang, {})
        piper = piper_model(config["voice"]) if config["engine"] == "piper" else None
        if config["engine"] == "kokoro" and kokoro is None:
            kokoro = kokoro_model()
        for key, text in data["phrases"][lang].items():
            if args.key and key not in args.key:
                continue
            print(f"{lang} {key}: {text}")
            if piper is not None:
                samples, rate = piper_audio(piper, text, lexicon)
            else:
                samples, rate = kokoro_audio(kokoro, config, text, lexicon)
            write_mp3(samples, rate, OUTPUT / lang / f"{key}.mp3")


if __name__ == "__main__":
    main()
