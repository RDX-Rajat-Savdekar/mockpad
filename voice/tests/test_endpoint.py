import numpy as np

from mockpad_voice.endpoint import END_FRAMES, FRAME, PRE_ROLL, START_FRAMES, Endpointer


def feed(endpointer, probability, count):
    return [r for _ in range(count)
            if (r := endpointer.feed(np.zeros(FRAME), probability)) is not None]


def test_speech_then_quiet_gives_one_utterance():
    e = Endpointer()
    feed(e, 0, 50)
    assert feed(e, 0.9, START_FRAMES + 20) == ["start"]
    (utterance,) = feed(e, 0, END_FRAMES)
    assert len(utterance) == (PRE_ROLL + 20 + END_FRAMES) * FRAME
    assert feed(e, 0, 100) == []


def test_a_short_noise_does_not_start_speech():
    e = Endpointer()
    for _ in range(20):
        assert feed(e, 0.9, START_FRAMES - 2) == []
        assert feed(e, 0, 5) == []


def test_a_pause_shorter_than_the_limit_does_not_end_speech():
    e = Endpointer()
    feed(e, 0.9, START_FRAMES)
    assert feed(e, 0, END_FRAMES - 1) == []
    assert feed(e, 0.9, 5) == []
    assert feed(e, 0, END_FRAMES - 1) == []
    assert len(feed(e, 0, 1)) == 1
