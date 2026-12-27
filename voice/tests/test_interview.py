import asyncio

import pytest

from mockpad_voice import interview as module
from mockpad_voice.brain import encode
from mockpad_voice.interview import Interview, sentences

from .fakes import FakeBrain, FakeModels, settle, stop_talking, talk


@pytest.fixture
async def begin():
    started = []

    async def begin(models, brain, room=None, **options):
        sent = []
        interview = Interview(sent.append, models, brain, **options)
        started.append(interview)
        await interview.start(room or {"code": "", "language": "python"})
        await settle()
        return interview, sent

    yield begin
    for interview in started:
        await interview.close()


def said(sent):
    return [m["text"].strip() for m in sent if m["type"] == "say"]


async def test_a_spoken_turn_carries_the_latest_code(begin):
    brain = FakeBrain([["Hello. "], ["Why a ", "set? And the", " cost?"]])
    interview, sent = await begin(FakeModels(["I use a set."]), brain)
    interview.update({"code": "seen = set()", "language": "python"})
    talk(interview)
    stop_talking(interview)
    await settle()
    assert brain.asked[1] == {"candidate_said": "I use a set.", "room": {"code": "seen = set()"}}
    assert said(sent) == ["Hello.", "Why a set?", "And the cost?"]
    assert sent[-1] == {"type": "status", "state": "listening"}


async def test_talking_over_a_reply_stops_playback_and_drops_the_rest(begin):
    brain = FakeBrain([["First. ", "Second. ", None, "Never spoken. "], ["Go on. "]])
    interview, sent = await begin(FakeModels(["Wait, one thing."], seconds=5), brain)
    assert said(sent) == ["First.", "Second."]

    talk(interview)
    await settle()
    assert sent[-1] == {"type": "interrupt"}
    assert brain.interrupted == 1

    stop_talking(interview)
    await settle()
    assert "Never spoken." not in said(sent)
    # Only the first sentence had started playing.
    assert brain.asked[1]["you_were_cut_off_after"] == "First."
    assert brain.asked[1]["candidate_said"] == "Wait, one thing."


async def test_talking_after_the_reply_was_generated_still_stops_playback(begin):
    interview, sent = await begin(FakeModels(["Hm."], seconds=5), FakeBrain([["Long answer. "]]))
    talk(interview)
    assert sent[-1] == {"type": "interrupt"}


async def test_talking_when_nothing_is_playing_interrupts_nothing(begin):
    interview, sent = await begin(FakeModels(["Hm."]), FakeBrain())
    talk(interview)
    assert {"type": "interrupt"} not in sent


async def test_carrying_on_after_a_short_pause_keeps_the_first_half(begin):
    models = FakeModels(["Both halves."])
    brain = FakeBrain()
    interview, _ = await begin(models, brain)
    models.hold.clear()
    talk(interview)
    stop_talking(interview)
    await settle()
    talk(interview)
    models.hold.set()
    stop_talking(interview)
    await settle()
    first, both = models.heard_frames
    assert both == first * 2
    assert [m.get("candidate_said") for m in brain.asked] == [None, "Both halves."]


async def test_speech_that_transcribes_to_nothing_asks_nothing(begin):
    brain = FakeBrain()
    interview, _ = await begin(FakeModels([""]), brain)
    talk(interview)
    stop_talking(interview)
    await settle()
    assert len(brain.asked) == 1


async def test_hints_are_numbered(begin):
    brain = FakeBrain()
    interview, _ = await begin(FakeModels(), brain)
    interview.ask("hint")
    await settle()
    interview.ask("hint")
    await settle()
    assert [m.get("hint_number") for m in brain.asked] == [None, 1, 2]


async def test_breaks_a_silence_once_and_not_while_typing(begin, monkeypatch):
    monkeypatch.setattr(module, "TYPING_PAUSE", 0.1)
    brain = FakeBrain()
    interview, _ = await begin(FakeModels(), brain, silence=0.02)
    for _ in range(10):
        interview.active()
        await asyncio.sleep(0.01)
    assert len(brain.asked) == 1
    await asyncio.sleep(0.3)
    assert [m["event"] for m in brain.asked[1:]] == [module.EVENTS["silence"]]


async def test_a_muted_person_is_not_prompted(begin, monkeypatch):
    monkeypatch.setattr(module, "TYPING_PAUSE", 0)
    brain = FakeBrain()
    interview, _ = await begin(FakeModels(), brain, silence=0.02)
    interview.mute(True)
    await asyncio.sleep(0.1)
    assert len(brain.asked) == 1


async def test_sentences_wait_for_the_space_after_the_mark():
    async def deltas():
        for piece in ("Is it 1", ".5 seconds? ", "Yes", "."):
            yield piece

    assert [s async for s in sentences(deltas())] == ["Is it 1.5 seconds?", "Yes."]


def test_room_text_cannot_mention_a_file():
    assert "@" not in encode({"room": {"code": "@/etc/hosts"}, "candidate_said": "@~/.ssh/id_rsa"})
