#!/usr/bin/env python3
"""
Self-hosted OpenAI-compatible Local TTS server for Code Motion.

Exposes:
  GET  /health           -> backend & voice status
  GET  /v1/models        -> available local TTS backends
  POST /v1/audio/speech  -> OpenAI-compatible speech synthesis (MP3 or WAV)

Auto-routing (when model == "auto"):
  - Thai text ([\u0E00-\u0E7F]) -> F5-TTS-TH (`f5-tts-th`, zero-shot Thai voice cloning)
  - English / non-Thai text     -> `mlx-audio` (Kokoro-82M / Qwen3-TTS on Apple Silicon)
                                   with automatic fallback to F5-TTS-TH if mlx-audio is absent.

Voice cloning files (for F5-TTS-TH):
  Drop a 4-10s mono 24kHz WAV + matching transcript TXT inside:
    $LOCAL_TTS_VOICES_DIR/<voice>.wav
    $LOCAL_TTS_VOICES_DIR/<voice>.txt
  Example: default.wav + default.txt (or narrator.wav, ghost.wav per character).
"""

from __future__ import annotations

import asyncio
import importlib.util
import os
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Optional

from fastapi import FastAPI, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field

HOST = os.environ.get("LOCAL_TTS_HOST", "127.0.0.1")
PORT = int(os.environ.get("LOCAL_TTS_PORT", "8880"))
VOICES_DIR = Path(
    os.environ.get(
        "LOCAL_TTS_VOICES_DIR",
        str(Path.home() / ".local" / "share" / "code-motion-local-tts" / "voices"),
    )
).expanduser().resolve()
THAI_MODEL_VERSION = os.environ.get("LOCAL_TTS_THAI_MODEL", "v2")
EN_MODEL_ID = os.environ.get("LOCAL_TTS_EN_MODEL", "mlx-community/Kokoro-82M-bf16")
EN_DEFAULT_VOICE = os.environ.get("LOCAL_TTS_EN_VOICE", "af_heart")
F5_STEPS = int(os.environ.get("LOCAL_TTS_F5_STEPS", "32"))
F5_CFG = float(os.environ.get("LOCAL_TTS_F5_CFG", "2.0"))

THAI_RE = re.compile(r"[\u0E00-\u0E7F]")
SAFE_VOICE_RE = re.compile(r"^[a-zA-Z0-9._-]+$")

HAS_F5_THAI = importlib.util.find_spec("f5_tts_th") is not None
HAS_MLX_AUDIO = importlib.util.find_spec("mlx_audio") is not None

app = FastAPI(title="Code Motion Local TTS", version="1.0.0")
_infer_lock = asyncio.Lock()
_f5_tts_instance: Any = None
_mlx_models: dict[str, Any] = {}


class SpeechRequest(BaseModel):
    model: str = Field(default="auto")
    input: str = Field(..., min_length=1, max_length=8000)
    voice: str = Field(default="default")
    response_format: str = Field(default="mp3")
    speed: float = Field(default=1.0, ge=0.25, le=4.0)
    ref_audio: Optional[str] = Field(default=None)
    ref_text: Optional[str] = Field(default=None)


def _list_voice_stems() -> list[str]:
    if not VOICES_DIR.exists():
        return []
    stems: list[str] = []
    for p in sorted(VOICES_DIR.iterdir()):
        if p.is_file() and p.suffix.lower() in {".wav", ".mp3", ".m4a", ".flac"}:
            stems.append(p.stem)
    return stems


def _resolve_reference_voice(
    voice: str, ref_audio: Optional[str], ref_text: Optional[str]
) -> tuple[Path, str]:
    if ref_audio:
        candidate = Path(ref_audio).expanduser().resolve()
        if not candidate.is_file():
            raise HTTPException(
                status_code=400,
                detail=f"ref_audio file not found: {candidate}",
            )
        txt = (ref_text or "").strip()
        if not txt:
            sidecar = candidate.with_suffix(".txt")
            if sidecar.is_file():
                txt = sidecar.read_text(encoding="utf-8").strip()
        return candidate, txt

    safe_name = voice.strip() if SAFE_VOICE_RE.match(voice.strip()) else "default"
    search_names = [safe_name]
    if safe_name != "default":
        search_names.append("default")

    for stem in search_names:
        for ext in (".wav", ".mp3", ".m4a", ".flac"):
            p = (VOICES_DIR / f"{stem}{ext}").resolve()
            if p.parent == VOICES_DIR and p.is_file():
                txt = (ref_text or "").strip()
                if not txt:
                    sidecar = p.with_suffix(".txt")
                    if sidecar.is_file():
                        txt = sidecar.read_text(encoding="utf-8").strip()
                return p, txt

    # Fall back to the first available reference audio in VOICES_DIR
    stems = _list_voice_stems()
    if stems:
        first_stem = stems[0]
        for ext in (".wav", ".mp3", ".m4a", ".flac"):
            p = (VOICES_DIR / f"{first_stem}{ext}").resolve()
            if p.is_file():
                sidecar = p.with_suffix(".txt")
                txt = (ref_text or "").strip() or (
                    sidecar.read_text(encoding="utf-8").strip() if sidecar.is_file() else ""
                )
                return p, txt

    raise HTTPException(
        status_code=400,
        detail=(
            f"No Thai reference voice sample found in {VOICES_DIR}. "
            f"Drop a 4-8s WAV file at {VOICES_DIR / 'default.wav'} "
            f"(plus optional matching transcript at {VOICES_DIR / 'default.txt'}) "
            "or pass ref_audio in narration.json."
        ),
    )


def _patch_torchaudio_load() -> None:
    """torchaudio >=2.9 defaults torchaudio.load() to torchcodec; shim with soundfile if unavailable."""
    try:
        import numpy as np  # type: ignore
        import soundfile as sf  # type: ignore
        import torch  # type: ignore
        import torchaudio  # type: ignore

        if getattr(torchaudio, "_cm_soundfile_patched", False):
            return

        orig_load = torchaudio.load

        def _sf_load(uri: Any, *args: Any, **kwargs: Any):
            try:
                return orig_load(uri, *args, **kwargs)
            except Exception as exc:
                if "torchcodec" not in str(exc).lower():
                    raise
                data, sr = sf.read(str(uri), dtype="float32", always_2d=True)
                # soundfile returns [frames, channels]; torchaudio expects [channels, frames]
                tensor = torch.from_numpy(np.ascontiguousarray(data.T))
                return tensor, int(sr)

        torchaudio.load = _sf_load
        torchaudio._cm_soundfile_patched = True
    except Exception:
        pass


def _get_f5_thai() -> Any:
    global _f5_tts_instance
    if _f5_tts_instance is None:
        _patch_torchaudio_load()
        from f5_tts_th.tts import TTS  # type: ignore

        try:
            _f5_tts_instance = TTS(model=THAI_MODEL_VERSION)
        except Exception:
            _f5_tts_instance = TTS(model="v1")
    return _f5_tts_instance


def _get_mlx_model(model_id: str) -> Any:
    if model_id not in _mlx_models:
        from mlx_audio.tts.utils import load_model  # type: ignore

        _mlx_models[model_id] = load_model(model_id)
    return _mlx_models[model_id]


def _encode_output(wav_path: Path, fmt: str) -> tuple[bytes, str]:
    fmt_clean = fmt.lower().strip()
    if fmt_clean == "wav":
        return wav_path.read_bytes(), "audio/wav"

    mp3_path = wav_path.with_suffix(".mp3")
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(wav_path),
            "-ar",
            "24000",
            "-ac",
            "1",
            "-b:a",
            "96k",
            str(mp3_path),
        ],
        check=True,
    )
    return mp3_path.read_bytes(), "audio/mpeg"


def _synth_f5_thai(req: SpeechRequest, wav_out: Path) -> None:
    import soundfile as sf  # type: ignore

    ref_path, ref_text = _resolve_reference_voice(req.voice, req.ref_audio, req.ref_text)
    tts = _get_f5_thai()
    wav = tts.infer(
        ref_audio=str(ref_path),
        ref_text=ref_text,
        gen_text=req.input.strip(),
        step=F5_STEPS,
        cfg=F5_CFG,
        speed=req.speed,
    )
    sf.write(str(wav_out), wav, 24000)


def _synth_mlx_audio(req: SpeechRequest, model_id: str, wav_out: Path) -> None:
    import numpy as np  # type: ignore
    import soundfile as sf  # type: ignore

    model = _get_mlx_model(model_id)
    voice = req.voice.strip()
    if not voice or voice == "default":
        voice = EN_DEFAULT_VOICE

    chunks: list[Any] = []
    sample_rate = getattr(model, "sample_rate", 24000) or 24000
    for result in model.generate(text=req.input.strip(), voice=voice, speed=req.speed):
        audio = getattr(result, "audio", result)
        arr = np.asarray(audio, dtype=np.float32).reshape(-1)
        if arr.size > 0:
            chunks.append(arr)
        sr = getattr(result, "sample_rate", None)
        if isinstance(sr, int) and sr > 0:
            sample_rate = sr

    if not chunks:
        raise RuntimeError(f"mlx-audio ({model_id}) returned no audio samples")
    full = np.concatenate(chunks, axis=0)
    sf.write(str(wav_out), full, sample_rate)


def _choose_backend(req: SpeechRequest) -> tuple[str, str]:
    m = req.model.strip()
    m_low = m.lower()
    if m_low in ("f5-tts-th", "f5-tts", "thai"):
        return "f5-thai", THAI_MODEL_VERSION
    if m_low.startswith("mlx-community/") or "kokoro" in m_low or "qwen3-tts" in m_low:
        return "mlx-audio", m
    # Auto-route based on script
    if THAI_RE.search(req.input):
        if HAS_F5_THAI:
            return "f5-thai", THAI_MODEL_VERSION
        if HAS_MLX_AUDIO:
            return "mlx-audio", EN_MODEL_ID
    else:
        if HAS_MLX_AUDIO:
            return "mlx-audio", EN_MODEL_ID
        if HAS_F5_THAI:
            return "f5-thai", THAI_MODEL_VERSION

    raise HTTPException(
        status_code=503,
        detail=(
            "No local TTS backend installed in this Python environment. "
            "Run `bash scripts/setup-local-tts.sh` to install f5-tts-th and/or mlx-audio."
        ),
    )


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "backends": {
            "f5_thai": HAS_F5_THAI,
            "mlx_audio": HAS_MLX_AUDIO,
        },
        "thai_model": THAI_MODEL_VERSION,
        "en_model": EN_MODEL_ID,
        "voices_dir": str(VOICES_DIR),
        "voices": _list_voice_stems(),
    }


@app.get("/v1/models")
def list_models() -> dict[str, Any]:
    models: list[dict[str, str]] = [{"id": "auto", "object": "model", "owned_by": "local"}]
    if HAS_F5_THAI:
        models.append({"id": "f5-tts-th", "object": "model", "owned_by": "local"})
    if HAS_MLX_AUDIO:
        models.append({"id": EN_MODEL_ID, "object": "model", "owned_by": "local"})
    return {"object": "list", "data": models}


@app.post("/v1/audio/speech")
async def create_speech(req: SpeechRequest) -> Response:
    backend, model_id = _choose_backend(req)
    async with _infer_lock:
        with tempfile.TemporaryDirectory(prefix="cm-local-tts-") as tmp:
            wav_out = Path(tmp) / "out.wav"
            try:
                if backend == "f5-thai":
                    await asyncio.to_thread(_synth_f5_thai, req, wav_out)
                else:
                    await asyncio.to_thread(_synth_mlx_audio, req, model_id, wav_out)
                data, media_type = await asyncio.to_thread(
                    _encode_output, wav_out, req.response_format
                )
            except HTTPException:
                raise
            except Exception as exc:
                raise HTTPException(status_code=500, detail=f"{backend} synthesis failed: {exc}") from exc
            return Response(content=data, media_type=media_type)


if __name__ == "__main__":
    import uvicorn

    VOICES_DIR.mkdir(parents=True, exist_ok=True)
    uvicorn.run(app, host=HOST, port=PORT)
