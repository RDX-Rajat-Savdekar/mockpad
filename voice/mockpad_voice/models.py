"""The speech models. Heavy imports stay inside `load` so tests never need them."""

import asyncio
import os
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from .endpoint import FRAME, SAMPLE_RATE

WHISPER = "base.en"
KOKORO = "mlx-community/Kokoro-82M-bf16"
VOICE = "am_michael"
CONTEXT = 64  # samples of the previous frame the detector wants in front of each frame


class SpeechDetector:
    """Silero, one frame at a time. Holds the state of one microphone stream."""

    def __init__(self, session):
        self._session = session
        self._h = self._c = np.zeros((1, 1, 128), "float32")
        self._tail = np.zeros(CONTEXT, "float32")

    def __call__(self, frame):
        window = np.concatenate([self._tail, frame])[None]
        self._tail = frame[-CONTEXT:]
        out, self._h, self._c = self._session.run(
            None, {"input": window, "h": self._h, "c": self._c}
        )
        return float(out.reshape(-1)[0])


class Models:
    def __init__(self):
        # One thread each: MLX arrays belong to the thread that made them, and a
        # transcript the person talked over must not run beside the next one.
        self._ears = ThreadPoolExecutor(1)
        self._mouth = ThreadPoolExecutor(1)

    async def load(self):
        cached = Path.home() / ".cache/huggingface/hub"
        if all((cached / f"models--{name}").exists() for name in
               ("Systran--faster-whisper-base.en", KOKORO.replace("/", "--"))):
            os.environ.setdefault("HF_HUB_OFFLINE", "1")
        os.environ.setdefault("CT2_VERBOSE", "-1")  # hides a start-up tip
        loop = asyncio.get_running_loop()
        await asyncio.gather(
            loop.run_in_executor(self._ears, self._load_ears),
            loop.run_in_executor(self._mouth, self._load_mouth),
        )

    def _load_ears(self):
        from faster_whisper import WhisperModel
        from faster_whisper.vad import get_vad_model

        self._vad = get_vad_model().session
        self._whisper = WhisperModel(WHISPER, device="cpu", compute_type="int8")
        self._transcribe(np.zeros(SAMPLE_RATE, "float32"))
        SpeechDetector(self._vad)(np.zeros(FRAME, "float32"))

    def _load_mouth(self):
        from mlx_audio.tts.utils import load_model

        self._kokoro = load_model(KOKORO)
        self._speak("Hello. Let's get started with the interview.")

    def detector(self):
        return SpeechDetector(self._vad)

    async def transcribe(self, audio):
        return await asyncio.get_running_loop().run_in_executor(self._ears, self._transcribe, audio)

    def _transcribe(self, audio):
        # One temperature: by default a doubtful transcript is decoded up to five more times.
        segments, _ = self._whisper.transcribe(
            audio, beam_size=1, temperature=0, condition_on_previous_text=False
        )
        return " ".join(s.text.strip() for s in segments if s.no_speech_prob < 0.6)

    async def speak(self, text):
        """Returns 24 kHz 16-bit samples."""
        return await asyncio.get_running_loop().run_in_executor(self._mouth, self._speak, text)

    def _speak(self, text):
        parts = self._kokoro.generate(text, voice=VOICE, lang_code="a", speed=1.0)
        audio = np.concatenate([np.array(p.audio).reshape(-1) for p in parts])
        # Kokoro puts about 0.4 s of silence at each end, which would delay every reply.
        loud = np.flatnonzero(np.abs(audio) > 0.005)
        if loud.size:
            audio = audio[max(0, loud[0] - 1_200): loud[-1] + 4_800]
        return (np.clip(audio, -1, 1) * 32767).astype("<i2")
