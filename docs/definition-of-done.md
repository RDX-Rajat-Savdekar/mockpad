# Definition of done

A change ships when every line that applies to it is true. The person or agent
who wrote it checks it first; someone who did not write it checks it again in
the running app before it merges.

## It works
- The full task works in a real browser with two people in the room, not only in tests.
- A bug fix comes with a test that fails without the fix.
- Refreshing, losing the connection, or closing the tab never loses someone's work.
- Checks pass: server tests, client tests, lint, build.

## Every state is designed
- Loading, empty, error, offline, and too-long content each show something deliberate.
- Errors say what happened and what to do next. Nothing fails silently or hangs.
- Destructive actions ask first or can be undone. No browser `alert` or `confirm` boxes.

## It feels consistent
- Colors, type, spacing, buttons, and panels come from shared tokens and components.
- Labels are plain sentence case and say what the control does.
- Nothing jumps as it loads. Motion is short and off under reduced-motion settings.

## Everyone can use it
- Every action works by keyboard, focus is visible, and dialogs close with Escape.
- Icon buttons have names; text contrast is at least 4.5 to 1.
- It is usable at 1200 px and 900 px wide. At phone width, pages other than the room work fully.

## It is fast
- Home page JavaScript is at most 150 KB compressed.
- Controls respond within 100 ms. Slower work shows progress.
- Large tools load only when they are needed.

## It is safe to run
- Anything people do not control is treated as untrusted: room code, question text, telemetry.
- Interviewer-only material never enters the shared document.
- Telemetry records failures and speed, never room content or identities.
