"""Paso 2 de la voz natural: genera los audios en inglés con Kokoro (voz neural
local, gratis, sin internet) y los deja en public/voice-en/ para la app.

Lee tools/out/voice-catalog.json (paso 1: `npx tsx tools/voice-catalog.ts`).
Por cada frase crea <file>.n.ogg (normal) y <file>.s.ogg (A1: despacio, por
frases cortas con pausas); por cada palabra o letra, <file>.w.ogg (lento).
Solo regenera lo que cambió.

Modelo: tools/voices/kokoro-v1.0.onnx + voices-v1.0.bin
(github.com/thewh1teagle/kokoro-onnx, release model-files-v1.0).

Uso:  npm run voice      (o tools/.venv/Scripts/python tools/tts/generate.py --voice af_heart)
"""

from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "tools/out/voice-catalog.json"
CACHE = ROOT / "tools/out/voice-cache.json"
OUT = ROOT / "public/voice-en"
MODEL = ROOT / "tools/voices/kokoro-v1.0.onnx"
VOICES = ROOT / "tools/voices/voices-v1.0.bin"

SPEED_NORMAL = 0.95   # un poco más pausado que la velocidad natural de Kokoro
SPEED_SLOW = 0.78     # A1
SPEED_WORD = 0.8
A1_PAUSE = 0.5        # segundos entre frases cortas en A1
SR = 24000


def ffmpeg() -> str:
    exe = shutil.which("ffmpeg")
    if not exe:
        sys.exit("Falta ffmpeg en el PATH (winget install Gyan.FFmpeg)")
    return exe


def trim(x: np.ndarray, thr: float = 0.008, margin: float = 0.03) -> np.ndarray:
    idx = np.where(np.abs(x) > thr)[0]
    if not len(idx):
        return x
    m = int(margin * SR)
    return x[max(0, idx[0] - m): min(len(x), idx[-1] + m)]


def normalize(x: np.ndarray, target_db: float = -19.0) -> np.ndarray:
    rms = float(np.sqrt(np.mean(x ** 2))) or 1e-9
    y = x * (10 ** (target_db / 20) / rms)
    peak = float(np.max(np.abs(y))) or 1e-9
    if peak > 0.95:
        y *= 0.95 / peak
    return y


def encode(x: np.ndarray, dst: Path, tmp: Path) -> None:
    wav = tmp / "clip.wav"
    sf.write(wav, x.astype(np.float32), SR)
    subprocess.run(
        [ffmpeg(), "-v", "error", "-y", "-i", str(wav), "-ac", "1", "-c:a", "libopus", "-b:a", "24k",
         "-application", "voip", "-frame_duration", "20", str(dst)],
        check=True,
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="af_heart", help="voz de Kokoro (af_heart, am_michael, ...)")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--limit", type=int, default=0, help="solo las primeras N (para probar)")
    args = ap.parse_args()

    if not CATALOG.exists():
        sys.exit("Primero: npx tsx tools/voice-catalog.ts")
    if not MODEL.exists() or not VOICES.exists():
        sys.exit("Falta el modelo de Kokoro en tools/voices/ (ver cabecera de este archivo)")

    from kokoro_onnx import Kokoro  # noqa: import tardío (lento)

    kokoro = Kokoro(str(MODEL), str(VOICES))

    def say(text: str, speed: float) -> np.ndarray:
        samples, sr = kokoro.create(text, voice=args.voice, speed=speed, lang="en-us")
        assert sr == SR, sr
        return trim(np.asarray(samples, dtype=np.float32))

    entries = json.loads(CATALOG.read_text(encoding="utf8"))
    if args.limit:
        entries = entries[: args.limit]
    cache = json.loads(CACHE.read_text(encoding="utf8")) if CACHE.exists() and not args.force else {}
    OUT.mkdir(parents=True, exist_ok=True)
    settings = f"{args.voice}|{SPEED_NORMAL}|{SPEED_SLOW}|{SPEED_WORD}|{A1_PAUSE}|v1"
    tmp = Path(tempfile.mkdtemp(prefix="civics-voice-"))
    tail = np.zeros(int(0.08 * SR), dtype=np.float32)
    made, t0 = 0, time.time()
    manifest: dict[str, str] = {}

    for i, e in enumerate(entries, 1):
        manifest[e["key"]] = e["file"]
        sig = hashlib.sha1(f"{settings}|{e['kind']}|{e['text']}|{e.get('slow')}".encode()).hexdigest()
        outs = [OUT / f"{e['file']}.n.ogg", OUT / f"{e['file']}.s.ogg"] if e["kind"] == "sentence" else [OUT / f"{e['file']}.w.ogg"]
        if cache.get(e["key"]) == sig and all(p.exists() for p in outs):
            continue
        if e["kind"] == "sentence":
            normal = normalize(say(e["text"], SPEED_NORMAL))
            gap = np.zeros(int(A1_PAUSE * SR), dtype=np.float32)
            parts = [say(p, SPEED_SLOW) for p in e["slow"]]
            slow = parts[0]
            for p in parts[1:]:
                slow = np.concatenate([slow, gap, p])
            encode(np.concatenate([normal, tail]), outs[0], tmp)
            encode(np.concatenate([normalize(slow), tail]), outs[1], tmp)
        else:
            encode(np.concatenate([normalize(say(e["text"], SPEED_WORD)), tail]), outs[0], tmp)
        cache[e["key"]] = sig
        made += 1
        if made % 50 == 0:
            CACHE.write_text(json.dumps(cache), encoding="utf8")
            print(f"  {i}/{len(entries)} · {made} nuevos · {time.time() - t0:.0f}s", flush=True)

    CACHE.write_text(json.dumps(cache), encoding="utf8")
    # quitar audios que ya no están en el catálogo
    keep = {f"{f}.{k}.ogg" for f in manifest.values() for k in ("n", "s", "w")}
    removed = 0
    if not args.limit:
        for p in OUT.glob("*.ogg"):
            if p.name not in keep:
                p.unlink()
                removed += 1
        (OUT / "manifest.json").write_text(json.dumps({"voice": args.voice, "clips": manifest}, ensure_ascii=False, separators=(",", ":")), encoding="utf8")
    size = sum(p.stat().st_size for p in OUT.glob("*.ogg")) / 1e6
    print(f"Listo: {made} generados, {removed} borrados, {len(manifest)} en total · {size:.1f} MB · {time.time() - t0:.0f}s")
    shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
