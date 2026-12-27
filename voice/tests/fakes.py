import asyncio

import numpy as np

from mockpad_voice.endpoint import END_FRAMES, FRAME, START_FRAMES

VOICE = (np.ones(FRAME) * 10_000).astype("<i2").tobytes()
QUIET = np.zeros(FRAME, "<i2").tobytes()


class FakeModels:
    """Loud frames count as speech, and every utterance has the next scripted transcript."""

    def __init__(self, transcripts=(), seconds=0.0):
        self.transcripts = list(transcripts)
        self.seconds = seconds
        self.heard_frames = []
        self.hold = asyncio.Event()
        self.hold.set()

    async def load(self):
        pass

    def detector(self):
        return lambda frame: float(abs(frame).max() > 0.1)

    async def transcribe(self, audio):
        self.heard_frames.append(len(audio) // FRAME)
        await self.hold.wait()
        return self.transcripts.pop(0)

    async def speak(self, text):
        return np.zeros(int(24_000 * self.seconds), "<i2")


class FakeBrain:
    """Replies with the scripted pieces; a None piece waits until the turn is cancelled."""

    def __init__(self, replies=()):
        self.replies = list(replies)
        self.asked = []
        self.interrupted = 0
        self.closed = False

    async def start(self, system_prompt):
        pass

    async def ask(self, payload):
        self.asked.append(payload)

    async def reply(self):
        for piece in self.replies.pop(0) if self.replies else ["Okay. "]:
            if piece is None:
                await asyncio.Event().wait()
            yield piece

    def interrupt(self):
        self.interrupted += 1

    async def close(self):
        self.closed = True


def talk(interview):
    for _ in range(START_FRAMES):
        interview.hear(VOICE)


def stop_talking(interview):
    for _ in range(END_FRAMES):
        interview.hear(QUIET)


async def settle():
    for _ in range(30):
        await asyncio.sleep(0)
