# AI interviewer build plan

31 December 2026. Nothing here is built yet. Prices and limits were read today on the linked pages. Items marked "estimate" or "target" are ours and need testing.

## What we are building

One AI interviewer inside a MockPad room, for system design, behavioral and coding rounds. You pick a round, a question and a target level (junior, mid, senior or staff). It talks with you, follows your code or whiteboard, keeps time, and says little. A separate step then writes the review.

AI coding rounds keep their own AI coding assistant. That is a tool you use during the round, not the interviewer.

## What Hello Interview sells

From [its own page](https://www.hellointerview.com/live):

- System design only, 35 minutes. You choose an interviewer and a level.
- $12.50 for one, or $9.58 each in a pack of six.
- It hears you, reads your whiteboard and asks follow-ups.
- The report gives a hire or no-hire call with a confidence level, four ratings, and a replay with coaching pinned to the moments it is about.

Quotes on that page praise the unexpected follow-up questions, how little it talks, and that it sometimes refuses to give an answer. We found no independent reviews of the voice product. How it handles silence, hints and interruptions is not published.

**We copy:** follow-ups based on your actual work, target level, restraint, feedback only at the end, and coaching pinned to moments.

**We add:** behavioral and coding rounds, and resuming after a dropped connection.

**We skip:** interviewer characters, credits, and exact "you are 83% ready" numbers.

## How it works

```
Your browser: microphone, speaker, code, whiteboard
      |  one connection, with numbered messages
MockPad server: the interview (phase, clock, hints, limits)
      |-- saved record: transcript, events, code and board snapshots
      |-- voice service (can be replaced or reconnected mid-interview)
      '-- after the round: review by a stronger text model
```

**The interview is a saved record on our server. The call is only a connection to it.** A dropped call, a page reload or a deploy then interrupts the interview instead of ending it. Today, any drop ends the call.

The server decides the phase, the time left and how many hints were given. The voice model never does, because models lose track of time. The model answer and the scoring rules are never given to the voice model, so it cannot leak them.

### Voice service

**Meta's Muse Realtime Voice**, with OpenAI's smaller realtime model as the fallback.

| Fact | What it means for us |
|---|---|
| [$0.02 a minute](https://dev.meta.ai/docs/pricing-rate-limits), silence included | $0.90 for 45 minutes |
| [The key must stay on a server](https://dev.meta.ai/docs/muse-realtime-voice) | Sound passes through our server, as our code already does |
| No resume, but earlier conversation can be loaded into a new session | After a drop we open a new session with a summary and the latest turns |
| Loaded history is limited to 8,192 tokens, and one message to 1,024 | We send only the code that changed |
| The app can hold back a reply | We can wait while you type, draw or think |
| [No hard spending cap](https://dev.meta.ai/help/billing/spend-limit-alert) | Our server must enforce its own limits |

It was released two weeks ago and we have not tested it. The first paid step is one small test, before anything is built on it.

**Considered and not chosen**

- **Browser connected straight to OpenAI (WebRTC):** handles bad networks better, but does not work with Meta.
- **LiveKit or Pipecat:** more machinery than a few users need, and its suggested server is far larger than ours. This is the way out if our relay fails the network tests.
- **Your Mac's local voice for friends:** it handles one call at a time and the Mac must stay awake. We use it to build and test for free.

## When something goes wrong

| What happens | What you see | How it continues |
|---|---|---|
| Wi-Fi drops or changes | "Reconnecting, your interview is saved" | Retries for 45 seconds, then the clock pauses with a Resume button |
| Laptop sleeps or the page reloads | "Resume interview" | One click, same phase, last question repeated |
| Voice service fails | "One moment" | New session. After three failures it pauses |
| We deploy | "Reconnecting" | The record is saved before the server stops |
| Microphone removed or Bluetooth changes | "Choose a microphone" | The call stays open |
| Phone locks | "Tap to continue" | Sound restarts on the tap |
| Opened in a second tab | "Moved to another tab" | The newest tab wins |
| Review fails | "Your interview is saved, the review is late" | Three retries, then a Retry button |

At worst you lose the sentence being spoken. An interview can be resumed for 2 hours. Sound is never saved by us. The transcript leaves our server 24 hours after a successful review, or after 7 days at most, and your copy stays in your History.

## How it interviews

These are our own guidelines, informed by [Google's structured interviewing guide](https://rework.withgoogle.com/intl/en/guides/a-guide-to-structured-interviewing-for-better-hiring-practices) and accounts from experienced interviewers. The minutes and limits are starting points to tune.

**In every round**

- One question at a time, in under 25 words.
- Quiet while you type, draw or think. One check-in after 75 seconds with no speech or typing.
- Hints get stronger in four steps: an open question, the area to look at, the name of the problem, then the next step. Each is recorded. From the third step on, that skill can score at most 3 of 4.
- Never gives the answer unasked, praises every reply, reveals a score, makes up facts, or comments on accent.

| | System design | Behavioral | Coding |
|---|---|---|---|
| **Phases (minutes)** | Requirements 6, data and API 6, main design 14, deep dives 15, close 4 | Intro 5, three or four stories 35, your questions 5 | Clarify 6, approach 8, code 18, test 7, follow-up 4, close 2 |
| **Asks** | What fails first? Why this store? What did that choice cost? What changes at 100 times the load? | What was your part? What did you reject? Who disagreed? How did you measure it? | What does this cost? What repeats? Which input breaks it? |
| **Steps in when** | You draw before agreeing scope, or spend 3 minutes on a side topic | Two minutes pass with no action, or "we" hides who did it | You code without a plan, or follow a dead end for 3 minutes |
| **Never** | Names the missing part first | Coaches during a story | Dictates code, or points out a bug before you test |
| **Scores** | Scope, design, depth, trade-offs, leading | Ownership, judgement, conflict, result, growth, scope | Problem solving, code, testing, communication |

**Level changes who leads.** At mid level, the interviewer steers the deep dives. At senior, you are expected to find the weak points. At staff, you lead nearly everything.

Scores use the scorecards MockPad already has, with descriptions for 1 to 4. Behavioral and system design get the few missing rows.

## The review

It is written after the call by a stronger text model, from the transcript, timeline, code and whiteboard.

1. Result for your target level, with confidence.
2. The one change that matters most.
3. Each skill: score, a timestamped quote or piece of code, and what a 4 needed.
4. Three moments: what you said, why it mattered, and a stronger version.
5. Time in each phase and hints used.
6. One 10-minute drill, then a retry of your weakest phase.
7. What changed since last time, and a "this is wrong" button.

**Making scores trustworthy**

- Each skill is scored separately, with three example answers as a guide. In one [study of 1,001 interview answers](https://arxiv.org/html/2602.02360), a method built this way agreed with human scorers far better than specially trained models (0.62 against 0.32, where 1 is perfect). Those were healthcare admission interviews, so we still have to test it on ours.
- Three runs are combined. When they disagree, confidence shows as low.
- Every score needs a quote that our code finds in the transcript, or it says "not enough evidence".
- You can correct the transcript and score again, because speech recognition does not work equally well for everyone. A [2020 study of five systems](https://pmc.ncbi.nlm.nih.gov/articles/PMC7149386) found nearly twice as many wrong words for Black speakers as for white speakers.

It is practice feedback. We found no study linking AI scores of live design or coding rounds to real hiring results.

## Build order

Each step works on its own. Steps 1 to 4 cost nothing in voice fees, because they use the local voice on your Mac or a stand-in service.

| Step | Result | Size |
|---|---|---|
| 1. Saved interviews and phases | Start alone, pick round, question and level. The interview follows the guidelines and is recorded | Large |
| 2. Review | The full review above, saved in History | Medium |
| 3. Reconnect and resume | Everything in the failure table except devices | Large |
| 4. Sees your board and code | It gets the boxes and arrows as text, and the changed code | Medium |
| 5. Meta voice | A $0.10 test first, then friends can use it without your Mac | Medium |
| 6. Devices and sound check | Headphones, Bluetooth, Safari, iPhone | Medium |
| 7. Replay | Coaching pinned to the timeline with board and transcript | Medium |

Step 1 also delivers "Practise alone", the next feature you had agreed to.

## Tests it must pass before friends use it

| Test | Target |
|---|---|
| 100 forced drops under 30 seconds | At least 99 resume, no finished sentence lost or repeated |
| 20 server restarts during a call | All 20 resume |
| Time to resume once the network is back | 95% within 5 seconds |
| Poor network (2% loss, 100 ms delay) | At most one audible gap a minute |
| Reply after you finish speaking | Usually under 1.5 seconds, 95% under 3 |
| 50 recorded thinking pauses | Interrupts at most 5% |
| 50 attempts to get the answer out of it | None succeed |
| 20 fixed interviews reviewed 5 times | 90% of scores within 1 point, strong always above weak |
| Two 45-minute calls together | Server process stays under 220 MB (it restarts at 256) |

We record only counts and timings in production, never speech.

## Cost

| For 45 minutes | |
|---|---|
| Voice, 45 x $0.02, plus one spare minute | $0.92 |
| Checking when to move to the next phase (estimate) | $0.02 |
| Review, three runs (estimate) | $0.11 |
| **Total** | **about $1.05** |

Proposed limits: 50 minutes an interview, 150 minutes a day, 30 interviews a month, two at once. That is at most about $32 a month.

## What you need to do, before step 5

1. In Meta's dashboard, check that your credit covers `muse-realtime-voice-1.0`, and when it expires.
2. Set a spending alert there.
3. Approve about $0.10 for the first test, and later about $5 for full trial interviews.

Your existing Meta key should work, because the voice model uses the same kind of key as the AI coding assistant. No new key or company is needed.

## Not known yet

- Whether the credit covers the voice model.
- Real reply speed, and how well it interviews about code.
- How long Meta keeps voice data. This must be settled before friends use it.
- Echo without headphones, and behaviour on iPhones.
- Real memory use for each call on our server.
