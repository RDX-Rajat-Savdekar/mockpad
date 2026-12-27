"""Decides when the person starts and stops talking."""

from collections import deque

import numpy as np

SAMPLE_RATE = 16_000
FRAME = 512  # samples (32 ms), the size the speech detector was trained on

START_FRAMES = 8  # about 250 ms of voice, so a cough or a key press does not interrupt
# About 450 ms of quiet. It can be this short because a reply takes over a second more to
# prepare, and carrying on in that time drops it before anything is heard.
END_FRAMES = 14
PRE_ROLL = 16  # frames kept from before the start, so the first syllable survives


class Endpointer:
    def __init__(self):
        self.speaking = False
        self._frames = deque(maxlen=PRE_ROLL)
        self._voiced = 0
        self._quiet = 0

    def feed(self, frame, probability):
        """Returns "start", the finished utterance as an array, or None."""
        self._frames.append(frame)
        if not self.speaking:
            self._voiced = self._voiced + 1 if probability > 0.5 else max(0, self._voiced - 2)
            if self._voiced < START_FRAMES:
                return None
            self.speaking = True
            self._quiet = 0
            self._frames = deque(self._frames)
            return "start"

        self._quiet = self._quiet + 1 if probability < 0.35 else 0
        if self._quiet < END_FRAMES:
            return None
        utterance = np.concatenate(self._frames)
        self.speaking = False
        self._voiced = 0
        self._frames = deque(maxlen=PRE_ROLL)
        return utterance
