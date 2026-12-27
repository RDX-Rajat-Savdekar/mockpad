"""One open Claude process per interview."""

import asyncio
import json
import os
import tempfile

COMMAND = [
    "claude", "-p", "--model", "haiku",
    # Otherwise some sessions think silently for up to 2 s first; turning thinking off
    # through the environment or settings did not stop that reliably.
    "--effort", "low",
    "--input-format", "stream-json", "--output-format", "stream-json",
    "--include-partial-messages", "--verbose",
    # The room's code and speech are untrusted: no tools, connected apps, settings or commands.
    "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--disable-slash-commands",
    "--no-session-persistence",
]


class BrainError(Exception):
    """Its message is shown to the person."""


def encode(payload):
    # Claude Code attaches the file behind any "@path" in a message, even with no tools,
    # so an "@" from the room must never reach it as that character.
    return json.dumps(payload, ensure_ascii=False).replace("@", "\\u0040")


class ClaudeBrain:
    def __init__(self):
        self._process = None
        self._busy = False

    async def start(self, system_prompt):
        self._folder = tempfile.TemporaryDirectory(prefix="mockpad-voice-")
        # A small environment, so a stray API key or a parent Claude session is not picked up.
        env = {k: os.environ[k] for k in ("HOME", "PATH", "USER", "LANG", "TMPDIR") if k in os.environ}
        try:
            self._process = await asyncio.create_subprocess_exec(
                *COMMAND, "--system-prompt", system_prompt,
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.DEVNULL,
                cwd=self._folder.name, env=env, limit=8 * 1024 * 1024,
            )
        except FileNotFoundError:
            raise BrainError("Claude Code is not installed on this Mac.") from None

    def _write(self, message):
        self._process.stdin.write(json.dumps(message).encode() + b"\n")

    async def _read(self):
        line = await self._process.stdout.readline()
        if not line:
            raise BrainError("Claude stopped unexpectedly. Start the interview again.")
        event = json.loads(line)
        if event["type"] == "result":
            self._busy = False
        return event

    async def ask(self, payload):
        while self._busy:  # the rest of a reply that was interrupted
            await self._read()
        self._write({"type": "user", "message": {"role": "user", "content": encode(payload)}})
        self._busy = True

    async def reply(self):
        while self._busy:
            event = await self._read()
            if event["type"] == "stream_event":
                text = event["event"].get("delta", {}).get("text")
                if text:
                    yield text
            elif event["type"] == "result" and event.get("is_error"):
                raise BrainError(f"Claude could not answer: {event.get('result') or 'unknown error'}")

    def interrupt(self):
        if self._busy:
            self._write({"type": "control_request", "request_id": "stop", "request": {"subtype": "interrupt"}})

    async def close(self):
        if self._process:
            if self._process.returncode is None:
                self._process.kill()
            await self._process.wait()
            self._folder.cleanup()
