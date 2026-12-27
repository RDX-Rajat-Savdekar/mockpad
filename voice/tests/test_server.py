import asyncio
import json

import pytest
from websockets.asyncio.client import connect
from websockets.exceptions import InvalidStatus

from mockpad_voice.server import ORIGINS, Service

from .fakes import FakeBrain, FakeModels

START = json.dumps({"type": "start", "room": {"code": "x = 1"}})


@pytest.fixture
async def running():
    brains = []

    def make_brain():
        brains.append(FakeBrain())
        return brains[-1]

    service = Service(FakeModels(), make_brain)
    async with service.listen(port=0) as server:
        await service.load()
        host, port = server.sockets[0].getsockname()
        yield f"ws://{host}:{port}", brains


async def receive(socket, kind):
    async with asyncio.timeout(2):
        while (message := json.loads(await socket.recv()))["type"] != kind:
            pass
    return message


@pytest.mark.parametrize("origin", ORIGINS)
async def test_mockpad_pages_can_connect(running, origin):
    async with connect(running[0], origin=origin) as socket:
        assert await receive(socket, "status") == {"type": "status", "state": "ready"}


@pytest.mark.parametrize("origin", [
    None, "null", "", "https://evil.example", "http://mockpad-kappa.vercel.app",
    "https://mockpad-kappa.vercel.app.evil.example", "https://evil-mockpad-kappa.vercel.app",
    "http://localhost:3000", "https://localhost:5173",
])
async def test_other_origins_are_refused(running, origin):
    with pytest.raises(InvalidStatus) as refused:
        async with connect(running[0], origin=origin):
            pass
    assert refused.value.response.status_code == 403


async def test_listens_on_this_computer_only(running):
    assert running[0].startswith("ws://127.0.0.1:")


async def test_leaving_ends_the_interview_and_frees_the_service(running):
    url, brains = running
    async with connect(url, origin=ORIGINS[0]) as first:
        await first.send(START)
        await receive(first, "say")
        async with connect(url, origin=ORIGINS[0]) as second:
            await second.send(START)
            assert "another tab" in (await receive(second, "error"))["message"]
    async with asyncio.timeout(2):
        while not brains[0].closed:
            await asyncio.sleep(0.01)
    async with connect(url, origin=ORIGINS[0]) as third:
        await third.send(START)
        await receive(third, "say")
