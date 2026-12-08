import argparse
import json
import re
import subprocess
import tarfile
import unicodedata
import urllib.request
from difflib import SequenceMatcher
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
CACHE = ROOT / ".cache"
AUDIO = REPO / "public" / "assets" / "voice"
WHISPER = "sherpa-onnx-whisper-turbo"
WHISPER_URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{WHISPER}.tar.bz2"


def whisper_folder():
    folder = CACHE / WHISPER
    if not folder.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        archive = CACHE / f"{WHISPER}.tar.bz2"
        urllib.request.urlretrieve(WHISPER_URL, archive)
        with tarfile.open(archive) as tar:
            tar.extractall(CACHE, filter="data")
        archive.unlink()
    return folder


def normalize(text):
    text = unicodedata.normalize("NFC", text.lower())
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", text)).strip()


def score(expected, heard):
    expected, heard = normalize(expected), normalize(heard)
    return SequenceMatcher(None, expected, heard[: len(expected) + 6]).ratio()


def main():
    import sherpa_onnx

    parser = argparse.ArgumentParser(description="Transcribe the generated callouts with Whisper and compare them with the phrases")
    parser.add_argument("--lang", action="append")
    parser.add_argument("--threshold", type=float, default=0.9)
    args = parser.parse_args()

    data = json.loads((ROOT / "phrases.json").read_text(encoding="utf-8"))
    folder = whisper_folder()
    failures = 0
    for lang in data["voices"]:
        if args.lang and lang not in args.lang:
            continue
        recognizer = sherpa_onnx.OfflineRecognizer.from_whisper(
            encoder=str(folder / "turbo-encoder.int8.onnx"),
            decoder=str(folder / "turbo-decoder.int8.onnx"),
            tokens=str(folder / "turbo-tokens.txt"),
            language=lang.split("-")[0],
            task="transcribe",
        )
        for key, text in data["phrases"][lang].items():
            pcm = subprocess.check_output(["ffmpeg", "-loglevel", "error", "-i", str(AUDIO / lang / f"{key}.mp3"), "-af", "adelay=250,apad=pad_dur=1", "-f", "s16le", "-ac", "1", "-ar", "16000", "-"])
            stream = recognizer.create_stream()
            stream.accept_waveform(16000, np.frombuffer(pcm, dtype=np.int16).astype(np.float32) / 32768)
            recognizer.decode_stream(stream)
            heard = stream.result.text.strip()
            value = score(text, heard)
            mark = "ok  " if value >= args.threshold else "FAIL"
            failures += value < args.threshold
            print(f"{mark} {lang} {key} {value:.2f} | {text} | {heard}")
    print(f"{failures} below {args.threshold}")


if __name__ == "__main__":
    main()
