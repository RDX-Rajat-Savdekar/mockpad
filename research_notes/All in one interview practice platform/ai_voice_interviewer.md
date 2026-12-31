# Realtime AI voice interviewer (as of 26 December 2026)

## What are the current speech-to-speech and cascaded options?

### Takeaway
The market changed in the second half of 2026: OpenAI (GPT-Live) and Google (Gemini Live Duplex 1) now sell full-duplex, per-minute voice models beside the older token-billed, turn-based ones. For a silent-coding interview, the token-billed `gemini-live-1` and `gpt-realtime-2.1` give the app more control. A cascade is the way to use Claude as the interviewer's brain.

### Cited Findings

**Comparison table** (prices are paid-tier list prices, USD)

| Option | Price | Session limit | Browser connection | Tools | Mid-session context |
|---|---|---|---|---|---|
| OpenAI `gpt-realtime-2.1` | Audio $32 in / $0.40 cached / $64 out per 1M; text $4 / $0.40 / $24; image $5 / $0.50 ([pricing](https://developers.openai.com/api/docs/pricing)) | 60 min ([docs](https://developers.openai.com/api/docs/guides/realtime-conversations)) | WebRTC; server does the SDP exchange or mints an ephemeral client secret ([docs](https://developers.openai.com/api/docs/guides/voice-webrtc.md)) | Yes | Text or image via `conversation.item.create`, silent until `response.create` ([docs](https://developers.openai.com/api/docs/guides/realtime-conversations)) |
| OpenAI `gpt-realtime-2.1-mini` | Audio $10 / $0.30 / $20; text $0.60 / $0.06 / $2.40 ([pricing](https://developers.openai.com/api/docs/pricing)) | Not checked separately | As above | Yes, but mini models may follow instructions and call functions less reliably ([docs](https://developers.openai.com/api/docs/guides/realtime-costs)) | As above |
| OpenAI `gpt-live-1.2` (full duplex) | $0.05/min active, $0.07 with video, $0.02 standby, plus backend model tokens ([model page](https://developers.openai.com/api/docs/models/gpt-live-1.2)) | A limit exists (`expired`), but no number is given ([docs](https://developers.openai.com/api/docs/guides/live-conversations)) | WebRTC; server posts SDP to `/v1/live/sessions` ([docs](https://developers.openai.com/api/docs/guides/voice-webrtc.md)) | Through "delegation" to a backend model ([docs](https://developers.openai.com/api/docs/guides/live-delegation)) | `session.thinking.append` (silent), `.commentary.append` (may be spoken), `.instructions.append`; 500 tokens each ([docs](https://developers.openai.com/api/docs/guides/live-conversations)) |
| Google `gemini-live-1` (GA) | Audio $3 in (or $0.005/min) / $12 out (or $0.018/min); text $0.75 / $4.50; cached audio $0.15, cached text $0.0375, implicit only ([pricing](https://aistudio.google.com/docs/pricing)) | Live Interactions API: up to 60 min per connection then reconnect, no 15-min cutoff ([docs](https://aistudio.google.com/docs/live-api/live-interactions)). Older `BidiGenerateContent`: 15 min audio / 2 min with video unless compression is on ([docs](https://aistudio.google.com/docs/live-api/session-management)) | WebRTC or WebSocket through Live Interactions, with tokens minted by the backend ([docs](https://aistudio.google.com/docs/live-api/live-interactions)) | Yes | Discrete text turns over the DataChannel; JPEG up to 1 FPS ([docs](https://aistudio.google.com/docs/live-api/live-interactions)) |
| Google `gemini-live-duplex-1` (v1beta, not GA) | $0.09/min audio, $0.105 with video, plus thinking tokens at $1.50 / $7.50 ([pricing](https://aistudio.google.com/docs/pricing)) | 60 min per leg, reconnectable; idle or detached sessions end after 60 s ([docs](https://aistudio.google.com/docs/live-api/duplex)) | WebRTC or WebSocket | Async only | **No mid-session text turns** ([docs](https://aistudio.google.com/docs/live-api/duplex)) |
| ElevenLabs Eleven Realtime v1 | $0.08/min connected audio plus LLM tokens (Mini $0.20 / $6; Max $1.80 / $9) ([pricing](https://elevenlabs.io/pricing/api)) | Not checked | Not checked | Not checked | Not checked |
| Deepgram Voice Agent (cascade) | $0.075/min Standard; $0.065 with your own LLM; $0.050 with your own LLM and TTS ([pricing](https://deepgram.com/pricing)) | Not checked | Not checked | Not checked | Not checked |
| LiveKit Agents (cascade or speech-to-speech) | Free Build plan: 1,000 agent minutes, 5,000 WebRTC minutes, 5 concurrent sessions; next plan from $50/mo ([pricing](https://livekit.com/pricing)) | Not checked | WebRTC | Yes | Your own agent code |
| Vapi | $0.05/min hosting plus models at cost; $5 credit ([pricing](https://vapi.ai/pricing)) | Not checked | Daily WebRTC listed as free | Not checked | Not checked |

**Other options with independent benchmark data** include Grok Voice 3.0, Amazon Nova 2.0 Sonic, Qwen Audio 3.x Realtime, Meta Muse Realtime Voice and Phonic — [Artificial Analysis](https://artificialanalysis.ai/speech-to-speech)

**Cascade parts**
- Streaming STT per minute: Deepgram Flux English $0.0065, Nova-3 $0.0048. TTS: Aura-2 $0.030 per 1K characters. New accounts get $200 credit with no expiry and no card — [Deepgram](https://deepgram.com/pricing)
- ElevenLabs Scribe v3 Live is $0.22/hour; Flash TTS is $0.04 per 1K characters — [ElevenLabs](https://elevenlabs.io/pricing/api)
- Claude, input / cache read / output per 1M: Haiku 5.5 $0.10 / $0.01 / $0.50 (prompts up to 100K tokens); Sonnet 5.6 $2 / $0.10 / $10; Opus 5.6 $4 / $0.20 / $20 — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Haiku 5.5 (`claude-haiku-5-5`, released 7 October 2026) is rated "Fastest" in the lineup. It takes text and images and outputs text. Adaptive thinking is on by default and steered by `effort` — [Claude docs](https://platform.claude.com/docs/en/models/haiku-5-5/overview)

**Model-specific facts that affect the choice**
- GPT-Live's client delegation mode lets the backend be any model or service you run. Your app keeps the transcript, runs the backend and appends results — [OpenAI](https://developers.openai.com/api/docs/guides/live-delegation)
- LiveKit, Pipecat and Agora integrations use `BidiGenerateContent` and do not yet support Duplex 1 or the Live Interactions API — [Google](https://aistudio.google.com/docs/live-api)
- `gpt-live-1` shuts down on 1 June 2027, with migration to 1.1 advised — [OpenAI, via search snippet](https://developers.openai.com/api/docs/models/gpt-live-1.md)
- On paid Gemini tiers your content is not used to improve products. On the free tier it is — [Google](https://aistudio.google.com/docs/pricing)

### Inferences
- Duplex 1 is a poor fit as the only channel for live code: text cannot be pushed mid-session, so code must arrive through a tool result or as 1 FPS video.
- `gemini-live-1` over WebRTC needs no media server: a small Node server mints the token and the browser answers tool calls from its own copy of the room document.
- A LiveKit cascade needs a long-running agent process as well as the existing Node server.

### Gaps
- Google's pages conflict on Duplex standby: the pricing page lists $0.02/min, while the duplex guide says there is no standby.
- Older Google Cloud pages say there is no native WebRTC; the newer AI Studio pages document it. I followed the newer pages, untested.
- GPT-Live access: Agora described the API as [waitlist-only in July](https://prod.agora.io/en/blog/openai-didnt-publish-gpt-lives-latency-so-we-measured-it). Public docs and prices exist now, but I did not confirm open access.
- `gpt-6-luna` prices, Pipecat, and Claude time-to-first-token figures were not collected.

## What would a 45-minute interview cost?

### Takeaway
With caching working, every credible option lands between about $0.40 and $5. The real risk is an uncached speech-to-speech session: the same `gpt-realtime-2.1` interview goes from about $1.93 to about $20.86.

### Cited Findings
- Realtime sends the whole conversation for each response, so later turns cost more. User audio is 10 tokens/s and assistant audio 20 tokens/s. Caching is automatic but best-effort, and editing history or tools reduces it. VAD drops silence from billing — [OpenAI](https://developers.openai.com/api/docs/guides/realtime-costs)
- Gemini Live bills every token in the context window on each turn, at about 25 audio tokens/s. Models with always-on proactive audio, including `gemini-live-1`, bill input for the whole time they listen — [Google](https://aistudio.google.com/docs/live-api/best-practices)
- GPT-Live cost formula: active minutes × active rate + standby minutes × standby rate + backend model cost — [OpenAI](https://developers.openai.com/api/docs/guides/realtime-costs)

### Inferences (my arithmetic, not vendor quotes)

**Assumptions:** 45 minutes; candidate speaks 12 min, interviewer 6 min, 27 min quiet; 60 model turns; 3,000-token system prompt; an 800-token code snapshot added every turn and never removed. Excludes reasoning tokens, transcription add-ons, images and extra tool-call responses, so treat speech-to-speech figures as floors.

**`gpt-realtime-2.1`, worked**
- New audio in: 12×60×10 = 7,200 (candidate) + about 7,080 (its own replies re-entering) = 14,280 × $32/M = $0.46
- New text in: 60×800 + 3,000 = 51,000 × $4/M = $0.20
- Re-read history: about 2.01M tokens over 60 turns × $0.40/M = $0.80
- Audio out: 6×60×20 = 7,200 × $64/M = $0.46
- **Total: about $1.93 fully cached, $20.86 with no caching**

| Option | Estimate | How |
|---|---|---|
| `gpt-realtime-2.1-mini` | $0.54 cached; $5.45 uncached | Same token counts |
| `gemini-live-1`, mic gated to speech | $0.40 cached; $3.78 uncached | New $0.12 + history $0.18 + out $0.11 |
| `gemini-live-1`, mic open 45 min | $0.77 cached; $8.31 uncached; $2.28 uncached with compression at 25K down to 8K | 67,500 input audio tokens |
| `gpt-live-1.2`, always active | $2.25 + backend | 45 × $0.05 |
| `gpt-live-1.2`, 18 min active + 27 standby | $1.44 + backend | $0.90 + $0.54; best case |
| `gemini-live-duplex-1` | $4.05 + thinking tokens ($4.73 with video) | 45 × $0.09 |
| Cascade: Flux + Haiku 5.5 + Aura-2 | $0.49 | STT $0.29 + LLM $0.035 + TTS $0.16 (900 words, about 5,400 characters) |
| Cascade: Flux + Sonnet 5.6 + Aura-2 | $0.94 | LLM $0.49 cached; $4.33 if caching fails |
| Cascade: Flux + Opus 5.6 + Aura-2 | $1.43 | LLM $0.98 cached |
| Deepgram Voice Agent, own LLM | $2.93 + LLM | 45 × $0.065 |
| Eleven Realtime | $3.60 + LLM | 45 × $0.08 |
| Vapi | $2.25 + all model costs | 45 × $0.05 |
| After-call evaluator (30K in, 4K out) | Haiku $0.005; Sonnet $0.10; Opus $0.20 | Any architecture |

- LLM rows assume 200 output tokens per call. Heavier thinking raises them.
- At 10 interviews a month, Gemini Live 1 is roughly $4–8 and the Sonnet cascade roughly $9–10. LiveKit's free 1,000 agent minutes cover about 22 such interviews.
- Claude's default cache lasts 5 minutes, so a long silence can expire it. A 1-hour cache write costs 2x base input.
- Appending full snapshots makes the context mostly code. Sending code only when needed cuts cost and distraction together.

### Gaps
- Real cache hit rates for a long interview are unknown. Log usage from one real session before trusting these numbers.
- Google publishes no caching row for `gemini-4-live`. A [forum thread](https://discuss.ai.google.dev/t/title-context-caching-or-cached-input-pricing-for-the-gemini-live-api-native-audio/186850) reports no caching on `gemini-3.8-live`. The cached estimate applies only to `gemini-live-1`.

## How should live code be given to the model?

### Takeaway
The strongest pattern found is a read-only pull tool (`get_code`) that returns the current buffer and last output, plus small event messages for moments that matter. I found no measured comparison of pull, push, diff and image approaches.

### Cited Findings
- **Pull tool.** The open-source Shadows interviewer gives an OpenAI Realtime agent `getEditorSnapshot` (code and output from the browser store) and `getTestResults`. Its prompt says to fetch fresh data every time because the code changes constantly, and to speak as if it can see the screen — [Shadows, `src/app/agentConfigs/myAgent.ts`](https://github.com/Tatsatbh/shadows)
- **Periodic snapshot.** A 20-person study used GPT-4o, Deepgram and LiveKit, and captured the editor every 3 seconds — [arXiv 2506.16542](https://arxiv.org/html/2506.16542v1)
- **Faster snapshot.** The Areté hackathon project analyses Monaco snapshots every 1.5 seconds — [Devpost, via search snippet only](https://devpost.com/software/n-a-gef6od)
- **Screen images.** Clair sends 1 FPS screen frames to Gemini Live. Its code also holds back audio and image blobs around tool calls to prevent connection error 1008 — [Clair, `ai/main.py`](https://github.com/andidev30/clair-ai)
- **Second model as watcher.** Owlyn has a separate small model watch the editor and whiteboard and forward observations to the voice agent — [author write-up](https://dev.to/rahmannugar/owlyn-building-a-multimodal-agent-ecosystem-for-live-technical-interviews-and-real-time-assistance-15hg)
- 1 FPS video can miss small text. Google advises up to 1280 px on the longest edge for screen share — [Google](https://aistudio.google.com/docs/live-api/duplex)
- Realtime accepts images as `input_image` items — [OpenAI](https://developers.openai.com/api/docs/guides/realtime-conversations)
- 55% of study participants wanted to run code or see test cases — [arXiv 2506.16542](https://arxiv.org/html/2506.16542v1)

### Inferences
- **Text for code, images only for the whiteboard.** Text is exact and cheap. The whiteboard's element list can give labels and arrows as text, with a PNG export only when the drawing changes materially.
- **Suggested contract:** `get_code()` returns numbered lines, language, cursor line and version; `get_run_output()`; `get_whiteboard()` returns labels plus an optional image; `get_time_left()`.
- **Push only events:** run finished, first test failure, long idle, large paste, five minutes left. Avoid raw keystroke diffs: the model must rebuild the file from them, and each one stays in context.
- The browser already holds the shared document, so it can answer tools with no server round trip. That is fine for practice, but a server-side reader is needed if results must be tamper-resistant.
- Candidate code is untrusted text. Label it as data and give the interviewer read-only tools.

### Gaps
- interviewing.io says its free AI Interviewer covers coding and system design, but publishes no design details — [FAQ](https://interviewing.io/faq). The Mercor engineering post returned 403.

## How should thinking silence be handled?

### Takeaway
Treat "finished talking" and "still coding" as different states. End-of-turn detection cannot tell them apart, so the app should decide when to nudge, using editor activity as well as audio.

### Cited Findings
- Semantic VAD waits at most 8 s (`low` eagerness), 4 s (`medium`, the default) or 2 s (`high`). Server VAD defaults to 500 ms of silence — [OpenAI API reference](https://developers.openai.com/api/reference/resources/realtime/client-events)
- `idle_timeout_ms` (server VAD only, 5–30 s) makes the model speak automatically after silence — [OpenAI API reference](https://developers.openai.com/api/reference/resources/realtime/client-events)
- With `create_response: false`, VAD still runs but the client decides when to call `response.create` — [OpenAI](https://developers.openai.com/api/docs/guides/realtime-conversations)
- Proactive audio is always on for `gemini-live-1` — [Google](https://aistudio.google.com/docs/live-api/capabilities). `BidiGenerateContent` sessions close after 120 s without client activity or model output — [Google](https://aistudio.google.com/docs/live-api/best-practices)
- GPT-Live standby wakes only on microphone speech — [OpenAI](https://developers.openai.com/api/docs/guides/live-conversations)
- Shadows sets a high VAD threshold (0.9) and 1,200 ms of silence, offers push-to-talk by turning detection off, and tells the model to hint only when asked or after 2+ minutes of silence or repeated failures — [Shadows source](https://github.com/Tatsatbh/shadows)
- LiveKit supports a semantic turn detector, manual push-to-talk, backchannel-aware interruption and resuming after a false interruption — [LiveKit](https://docs.livekit.io/agents/logic/turns/)

**What goes wrong**
- One developer's interviewer froze for 14 s, then repeated its question, and the candidate hung up. Separating "finished" from "still thinking" cut false positives from 18% to 2% (self-reported) — [author write-up](https://dev.to/ambalogun/why-i-chose-voice-over-chat-for-ai-interviews-and-why-it-almost-backfired-2fab)
- 85% of study participants raised conversational style or timing issues, despite a reported average latency of about 300 ms — [arXiv 2506.16542](https://arxiv.org/html/2506.16542v1)
- In Agora's test, GPT-Live-1 had 1 false interruption in 60 probes against 22 for the older turn-based voice mode — [Agora](https://prod.agora.io/en/blog/openai-didnt-publish-gpt-lives-latency-so-we-measured-it)

### Inferences
- **Suggested policy:** typing means stay quiet; no typing and no speech for about 60–90 s means one light check-in; about 2–3 min stuck means offer a hint. Reset after each nudge, never nudge twice in a row, and tell the model why it is speaking. These thresholds are starting points to tune.
- `idle_timeout_ms` tops out at 30 s and ignores typing, so it is the wrong tool here.
- GPT-Live standby saves money during coding but conflicts with proactive nudges, because the app has no documented way to wake it.
- Ship a visible "thinking" or mute control and push-to-talk from day one, both for noisy rooms and as a fallback.

### Gaps
- No study was found on the best nudge timing in coding interviews.

## What latency is realistic?

### Takeaway
Plan for roughly 0.5–1.5 s to first audio, slower when the model reasons or calls a tool. Sub-500 ms claims are mostly vendor or server-side figures.

### Cited Findings

| Figure | Source | Type |
|---|---|---|
| Time to first audio: Gemini 4 Live 0.41 s; Gemini Live 1 (High) 0.55 s; Duplex 1 0.58 s; Eleven Realtime Max 0.57 s; GPT-Realtime-2.1 0.97 s (Minimal) / 1.21 s (High); mini 0.85 s / 4.28 s; GPT-Live-1.2 1.40 s | [Artificial Analysis](https://artificialanalysis.ai/speech-to-speech) | Independent, on audio reasoning questions; not a live call |
| GPT-Live-1 about 205 ms faster than Advanced Voice Mode at the median; stopping on barge-in 498 ms slower | [Agora](https://prod.agora.io/en/blog/openai-didnt-publish-gpt-lives-latency-so-we-measured-it) | Measured, n=30, one phone; Agora sells related infrastructure |
| OpenAI Realtime by phone: median perceived 3,101 ms with server VAD, 2,412 ms with local VAD | [developer test](https://dev.to/nick_lackman/dude-wheres-my-response-cutting-600ms-from-every-voice-ai-turn-with-local-vad-8j5) | Measured, 50 turns per setup, one author |
| Cascade: 1,115 ms median mouth-to-ear | [Twilio](https://www.twilio.com/en-us/blog/developers/best-practices/guide-core-latency-ai-voice-agents) | Vendor target, via search snippet |
| Flux end-of-turn about 260 ms p50 | [Deepgram](https://deepgram.com/learn/real-time-voice-ai-stack-agents-architecture-guide) | Vendor claim, via search snippet |

- One interviewer builder found instant replies uncanny and settled on about 800 ms — [author write-up](https://dev.to/ambalogun/why-i-chose-voice-over-chat-for-ai-interviews-and-why-it-almost-backfired-2fab)

### Inferences
- An interviewer tolerates more delay than a support bot, so a cascade is viable. Barge-in and not talking over the candidate matter more than the last 300 ms.

### Gaps
- No like-for-like browser measurement of these options with Claude in the loop was found.

## What is free or nearly free?

### Takeaway
A usable prototype can cost nothing in voice fees, but it will feel turn-based. For natural interruption, vendor free tiers are a better route than local models.

### Cited Findings
- `gemini-live-1` has a free tier, but free-tier content is used to improve Google's products — [Google pricing](https://aistudio.google.com/docs/pricing). Duplex 1's free tier allows 1 concurrent session and 5 requests per day — [Google](https://aistudio.google.com/docs/live-api/duplex)
- Deepgram's $200 credit — [Deepgram](https://deepgram.com/pricing) — and LiveKit's free Build plan — [LiveKit](https://livekit.com/pricing) — cover a small cascade.
- Browser speech recognition is not Baseline, and some browsers send audio to a server by default — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition)
- Support data: Chrome and Edge 139+ and Firefox 160+ on desktop support on-device recognition (`processLocally`). Safari has only prefixed recognition (14.1+) and no `processLocally`; Chrome on Android lacks it too — [MDN compat data](https://unpkg.com/@mdn/browser-compat-data/data.json)
- Kokoro (82M parameters) runs in the browser on WebGPU, with WASM as a fallback — [kokoro-js](https://npmjs.com/package/kokoro-js)
- A fully in-browser loop (Silero VAD, Whisper Tiny/Base, local LLM, Kokoro) exists. Its maker says "The latency isn't amazing yet" — [Hacker News](https://news.ycombinator.com/item?id=47123980)

### Inferences
- **Cheapest decent hybrid:** browser recognition, Claude Haiku 5.5 or Sonnet 5.6, and Kokoro in the browser. Only the LLM is billed: about $0.04–$0.49 per interview under the assumptions above.
- Costs of that route: a first-load model download, technical words misheard ("memoize", "O of n log n"), browser-specific behaviour, and echo and barge-in handling you must build yourself.
- Local models also compete with in-browser code execution for memory and CPU.

### Gaps
- No trustworthy latency or word-error benchmarks for Moonshine, Whisper or Kokoro in the browser were found.

## How reliable is LLM scoring against a rubric?

### Takeaway
Good enough for practice feedback and trends, not for a trustworthy hire/no-hire verdict. The best-supported improvement is scoring one criterion at a time with calibrated examples.

### Cited Findings
- On 1,001 mini-interview answers, separate per-criterion scoring agents reached average agreement (QWK) of 0.621, against 0.316 for the best fine-tuned baseline. On one question, splitting criteria raised agreement from 0.363 to 0.533 — [arXiv 2602.02360](https://arxiv.org/html/2602.02360)
- In that paper, low/medium/high examples and task-specific rubrics helped. On an essay benchmark, removing examples cut agreement from 0.663 to 0.503, and a generic rubric cut it from 0.638 to 0.561 — [arXiv 2602.02360](https://arxiv.org/html/2602.02360)
- An LLM judge rating interview excerpts matched the median human at Krippendorff's alpha 0.60–0.80, against 0.62–0.70 between humans. It judged the interviewer's behaviour, not candidate skill — [arXiv 2610.12023](https://arxiv.org/pdf/2610.12023)
- LLM judges of code are sensitive to model choice, task format and prompt design — [arXiv 2604.16790, via search snippet](https://arxiv.org/pdf/2604.16790)
- Shadows and Owlyn both score after the session with a separate evaluator — [Shadows](https://github.com/Tatsatbh/shadows), [Owlyn](https://dev.to/rahmannugar/owlyn-building-a-multimodal-agent-ecosystem-for-live-technical-interviews-and-real-time-assistance-15hg)

### Inferences
- **Suggested evaluator:** after the call, give a separate model the timestamped transcript, code versions, run results and hints given. Score each rubric line on its own, require a quote or code line per score, and allow "not enough evidence".
- Take correctness from tests, not from the model's opinion.
- A separate evaluator also keeps the live interviewer from being swayed by rapport, and can use a stronger, slower model for $0.10–$0.20.
- Check it by running the same session three times and by scoring a few sessions yourself or with friends.

### Gaps
- No study was found on LLM scoring of live coding interviews against hiring decisions.
- Evidence quotes are widely recommended, but I found no measured gain. The interview-scoring paper lists quoted justifications as future work.

## How should keys, spend and consent be handled?

### Takeaway
Keep vendor keys on the Node server, issue one short-lived session per authenticated user, and enforce your own time cap as well as the vendor's limit. Treat recording as opt-in for everyone in the room.

### Cited Findings
- OpenAI says standard keys belong on the server only. The server can exchange SDP itself or mint a client secret, and can attach a hashed user ID as a safety identifier — [OpenAI](https://developers.openai.com/api/docs/guides/voice-webrtc.md)
- Gemini `BidiGenerateContent` tokens default to 1 minute to start a session and 30 minutes of use, can be limited to one use, and can lock the model and config — [Google](https://aistudio.google.com/docs/live-api/ephemeral-tokens)
- Live Interactions tokens are tied to one interaction and default to 30 minutes (maximum 20 hours). They gate only the handshake, so an open session keeps running after expiry — [Google](https://aistudio.google.com/docs/live-api/live-interactions)
- OpenAI hard spend limits work per organization, project or key and return 429. Enforcement can lag slightly, and alerts alone do not stop traffic — [OpenAI](https://developers.openai.com/api/docs/guides/spend-limits)
- AI Studio has project spend caps, but billing data can lag by about 10 minutes — [Google, via search snippet](https://blog.google/innovation-and-ai/technology/developers-tools/more-control-over-gemini-api-costs/)
- US federal law and most states need one party's consent to record; roughly 11 states, including California and Florida, generally need everyone's. Counts differ by source — [Justia survey, via search snippet](https://justia.com/50-state-surveys/recording-phone-calls-and-conversations)

### Inferences
- **Server controls:** require login before issuing a token; allow one active session per user; keep daily and monthly minute quotas; store the session ID and close it at 50–60 minutes. Do not rely on token expiry to end a Gemini session.
- **Prepaid credit with auto-recharge off, in a separate project,** is a sensible backstop.
- **Consent:** show a pre-join notice naming the voice vendor, what is stored and for how long. Require everyone to agree, show a recording indicator, and offer deletion. Default to keeping the transcript but not raw audio. This is not legal advice.
- Use a paid tier for friends' sessions, since Gemini's free tier uses content for product improvement.

### Gaps
- OpenAI does not say whether a hard limit cuts off an active voice session.
- Rules outside the US and biometric voiceprint law were not researched.

## Which architecture does the evidence favour?

### Takeaway
Build the interviewer logic (state, tools, nudges, evaluator) independently of the voice vendor, then start with one of two routes. My lean is `gemini-live-1` over WebRTC first.

### Cited Findings
- `gemini-live-1` scores 90 on the speech-to-speech index with 0.55 s to first audio. GPT-Live-1.2 scores 88 with 1.40 s, and GPT-Realtime-2.1 High 73 with 1.21 s — [Artificial Analysis](https://artificialanalysis.ai/speech-to-speech)

### Inferences

| Route | Choose it when | Main drawback |
|---|---|---|
| **A. `gemini-live-1`, browser WebRTC** | You want the fastest path to a call-like feel at about $0.40–0.80 per interview with little server work | New API; always-on proactive audio may talk during coding |
| **B. Cascade with Claude** (LiveKit Agents, Deepgram) | Interview judgement and exact silence control matter most, at about $0.50–1.40 | An extra always-on agent process; more parts to tune |
| **C. `gpt-realtime-2.1`** with `create_response: false` | You want explicit control over when it speaks, plus a mature browser API | About $1.93 cached, much more if caching breaks |
| **D. GPT-Live or Duplex 1** | Natural full-duplex talk matters more than control | Per-minute billing through silence; limited (GPT-Live) or no (Duplex) text push |

**Cheapest way to settle it:** a one-day spike of A and C using the same `get_code` tool and nudge policy. Run one real 45-minute session on each. Log usage tokens, false interruptions and unwanted remarks during silent coding. Move to B if the interviewer's questions feel shallow.

### Gaps
- Nothing here was tested hands-on. How `gemini-live-1` behaves through long typing silences is the biggest unknown for route A.
