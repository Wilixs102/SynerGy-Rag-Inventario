"""Transcripción local; audio acotado en memoria, nunca se guarda ni se registra."""
import io
import os
import threading
import time
from contextlib import asynccontextmanager
from pathlib import Path

import av
import numpy as np
from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from faster_whisper import WhisperModel

MAX_BYTES = 4 * 1024 * 1024
MAX_SECONDS = 30
RATE = 16000
MODEL_PATH = Path(os.environ.get("SYNERGY_VOZ_MODELO", Path(__file__).resolve().parents[2] / ".local/voz-modelos/base"))
NOMBRES_PATH = Path(__file__).resolve().parents[2] / ".local/voz-nombres.txt"
# Vocabulario local de ayuda: nunca sustituye automáticamente identidades.
def contexto_voz():
    base = "Consultas de inventario en español: equipos asignados, laptops, mouse, teclado, monitor, marca, modelo, custodio y actas."
    if NOMBRES_PATH.is_file():
        nombres = [n.strip() for n in NOMBRES_PATH.read_text(encoding="utf-8-sig").splitlines() if n.strip()]
        base += " Nombres propios: " + ", ".join(nombres)[:700] + "."
    return base

model = None
lock = threading.Lock()


def decode_limited(data: bytes):
    """Decodifica por bloques y corta archivos de duración excesiva antes de transcribir."""
    pieces, samples = [], 0
    with av.open(io.BytesIO(data)) as container:
        resampler = av.AudioResampler(format="s16", layout="mono", rate=RATE)
        for frame in container.decode(audio=0):
            for converted in resampler.resample(frame):
                arr = converted.to_ndarray().flatten()
                samples += arr.size
                if samples > RATE * MAX_SECONDS:
                    raise ValueError("El audio supera los 30 segundos.")
                pieces.append(arr)
        for converted in resampler.resample(None):
            arr = converted.to_ndarray().flatten()
            samples += arr.size
            if samples > RATE * MAX_SECONDS:
                raise ValueError("El audio supera los 30 segundos.")
            pieces.append(arr)
    if samples < RATE // 4:
        raise ValueError("El audio está vacío o es demasiado corto.")
    return np.concatenate(pieces).astype(np.float32) / 32768.0


@asynccontextmanager
async def lifespan(app):
    global model
    model = WhisperModel(str(MODEL_PATH), device="cpu", compute_type="int8", cpu_threads=4,
                         local_files_only=True)
    yield
    model = None


app = FastAPI(lifespan=lifespan, docs_url=None, redoc_url=None)


@app.get("/salud")
def salud():
    return {"disponible": model is not None, "motor": "faster-whisper", "modelo": "base", "local": True}


def transcribir(data):
    if not lock.acquire(blocking=False):
        raise HTTPException(429, "El transcriptor está ocupado; intenta de nuevo en unos segundos.")
    try:
        try:
            audio = decode_limited(data)
        except Exception:
            raise HTTPException(400, "Audio inválido, vacío o de más de 30 segundos.")
        if model is None:
            raise HTTPException(503, "El transcriptor no está listo.")
        inicio = time.perf_counter()
        segments, _ = model.transcribe(audio, language="es", beam_size=3, vad_filter=True,
                                      condition_on_previous_text=False,
                                      initial_prompt=contexto_voz())
        text = " ".join(s.text.strip() for s in segments).strip()
        if not text:
            raise HTTPException(422, "No detecté palabras. Acércate al micrófono e intenta de nuevo.")
        if len(text) > 3000:
            raise HTTPException(400, "La transcripción es demasiado larga.")
        return {"transcripcionMs": round((time.perf_counter() - inicio) * 1000), "texto": text, "motor": "faster-whisper", "modelo": "base", "local": True}
    finally:
        lock.release()


@app.post("/transcribir")
async def recibir(request: Request):
    if request.headers.get("content-type", "").split(";")[0] != "application/octet-stream":
        raise HTTPException(415, "Se requiere audio binario.")
    data = bytearray()
    async for chunk in request.stream():
        data.extend(chunk)
        if len(data) > MAX_BYTES:
            raise HTTPException(413, "El audio supera 4 MB.")
    if not data:
        raise HTTPException(400, "No se recibió audio.")
    return await run_in_threadpool(transcribir, bytes(data))
