"""Starts the voice interviewer on this computer only."""

import argparse
import asyncio
import errno
import json
import logging

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed

from .brain import BrainError, ClaudeBrain
from .endpoint import FRAME
from .interview import Interview
from .models import Models

HOST, PORT = "127.0.0.1", 4517
# Any website can open a socket to this computer, and this service hears the microphone
# and spends Claude usage, so only MockPad's own pages may connect.
ORIGINS = [
    "https://mockpad.rajatsavdekar.dev",
    "https://mockpad-kappa.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


class Service:
    def __init__(self, models, make_brain=ClaudeBrain, silence=75):
        self._models = models
        self._make_brain = make_brain
        self._silence = silence
        self._loaded = asyncio.Event()
        self._in_use = False

    async def load(self):
        await self._models.load()
        self._loaded.set()

    def listen(self, port=PORT):
        return serve(self._connection, HOST, port, origins=ORIGINS, max_size=256 * 1024)

    async def _connection(self, socket):
        outbox = asyncio.Queue()

        async def deliver():
            while True:
                await socket.send(json.dumps(await outbox.get()))

        sender = asyncio.create_task(deliver())
        try:
            if not self._loaded.is_set():
                outbox.put_nowait({"type": "status", "state": "loading"})
                await self._loaded.wait()
            outbox.put_nowait({"type": "status", "state": "ready"})
            await self._serve_interview(socket, outbox.put_nowait)
        except ConnectionClosed:
            pass
        finally:
            sender.cancel()

    async def _serve_interview(self, socket, send):
        interview = None
        try:
            async for message in socket:
                if isinstance(message, bytes):
                    if interview and len(message) == FRAME * 2:
                        interview.hear(message)
                    continue
                message = json.loads(message)
                kind = message["type"]
                if kind == "start" and not interview:
                    if self._in_use:
                        send({"type": "error", "message": "An interview is already running in another tab. End it there first."})
                        continue
                    self._in_use = True
                    interview = Interview(send, self._models, self._make_brain(), self._silence)
                    try:
                        await interview.start(message["room"])
                    except BrainError as error:
                        send({"type": "error", "message": str(error)})
                elif not interview:
                    continue
                elif kind == "end":
                    ending, interview = interview, None
                    await self._leave(ending)
                elif kind == "room":
                    interview.update(message["room"])
                elif kind == "active":
                    interview.active()
                elif kind == "mute":
                    interview.mute(bool(message["on"]))
                elif kind in ("repeat", "hint"):
                    interview.ask(kind)
        finally:
            if interview:
                await self._leave(interview)

    async def _leave(self, interview):
        await interview.close()
        self._in_use = False


async def run(silence):
    service = Service(Models(), silence=silence)
    async with service.listen():
        print("Loading the voice models…", flush=True)
        await service.load()
        print("Ready. Open the voice bubble in a MockPad room. Press Control-C to stop.", flush=True)
        await asyncio.get_running_loop().create_future()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--silence", type=float, default=75, metavar="SECONDS",
                        help="how long to wait before the interviewer checks in (default 75)")
    # Libraries may quote the text they are given, and nothing from the room may be logged.
    logging.disable(logging.CRITICAL)
    try:
        asyncio.run(run(parser.parse_args().silence))
    except KeyboardInterrupt:
        pass
    except OSError as error:
        if error.errno != errno.EADDRINUSE:
            raise
        raise SystemExit("The voice interviewer is already running.") from None
