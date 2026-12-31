# Build one room around every question

Put both products behind one React app, with the question as the starting point and the room as the place where any round happens. Keep the bank as its own content build, and let it publish versioned files that a room imports by question ID. Keep the existing visual style; the ideas worth borrowing from other platforms are practice mechanics, not looks. Fix the foundations before adding AI: room data must survive, code must run locally, the whiteboard must sync per shape, and the home page must stop downloading the editor. The AI interviewer should then join the same room as a participant, read code through a read-only tool, and score against the same rubric a friend uses. A 45-minute voice session should cost roughly $0.40 to $2 if caching works, and up to about $21 on the worst option if it does not, so the first sessions need a hard cap and usage logging. The largest gap is content rather than engineering: only 94 of 311 questions have a written solution approach, and the bank holds just 8 system design and 6 AI-assisted questions. No voice option was tested hands-on for this report, so the vendor choice below is a recommendation to trial, not a settled answer.

*Evidence labels: "local measurement" means the project audit of 26 December 2026. "Local inspection" means I read the code or data in the two repositories on the same date. Cost figures marked as estimates are arithmetic from list prices, not vendor quotes.*

## Borrow the practice mechanics and keep the style

The market splits into content libraries, human mocks and AI practice. None of the reviewed products combined a friend-run room, an AI interviewer in that same room, private interviewer guidance and one history across round types. The review was broad but not exhaustive, so treat that as a promising gap rather than proof that nobody fills it. It also happens to be what these two apps are closest to becoming.

| Source | Borrow | Leave out |
|---|---|---|
| Hello Interview | Two separate modes: [guided practice with feedback after each step](https://www.hellointerview.com/practice/overview), and a [35-minute spoken mock with feedback only at the end](https://www.hellointerview.com/live) on a synced replay | Hire/no-hire verdicts; paid mock credits |
| interviewing.io | Voice-first calls without video ([home page](https://interviewing.io/)), and a [replayable Excalidraw board](https://interviewing.io/blog/building-interviewing-ios-collaborative-replayable-whiteboard) rebuilt from timestamped element changes | A marketplace of paid interviewers |
| CoderPad | Follow-up parts that the interviewer [reveals to the candidate one at a time](https://coderpad.io/resources/docs/interview/question-bank/creating-and-editing-a-question/) | Cheating surveillance; friends do not need it |
| HackerRank | [Collapsible guidelines beside the description](https://hackerrank-knowledge-base.help.usepylon.com/articles/1982891156-recommended-questions-and-interviewer%E2%80%99s-guidelines) | Employer reporting |
| design-room (open source) | AI behaviour rules: [one question at a time, never says whether an answer is right, weakest hint first](https://github.com/nirmata78/design-room) | Forking it; it is a reference, not a base |

Two popular features lack evidence. No reviewed product had a validated readiness score, and interviewing.io's own data found only **about 20% of interviewees perform consistently** from one interview to the next ([interviewing.io](https://interviewing.io/blog/after-a-lot-more-data-technical-interview-performance-really-is-kind-of-arbitrary)). Show the last five scores per skill instead of a single percentage. Likewise, the claim that five mocks nearly doubles pass rates is correlational and comes from a company that sells mocks ([interviewing.io](https://interviewing.io/blog/technical-interview-practice-gap)).

Spaced retrying is better supported. A 2013 review rated practice testing and distributed practice the two high-utility techniques of ten ([Duke](https://scholars.duke.edu/publication/954654)), although that evidence is about learning in general, not interviews. A plain fixed schedule is enough to start, with the retry date set by the result: solved alone, solved with hints, or not solved.

## Import by question ID, and never sync the answers

**Start with a link, then merge the apps.** The quickest useful version is a "Practise in a room" button that opens a new room with a question ID. The room fetches that question from the bank's published data, writes the prompt, starter code, round type and timer into the shared document, and records the content version. The full merge comes next: one app shell in which the bank, lab and room are separately loaded routes. Both apps already use React 19, Vite, Monaco and Excalidraw (local inspection), so the merge removes duplication instead of adding it. The alternative, two sites joined only by links, is less work but leaves two navigation systems, two code runners and no shared history.

**The answers need a different path from the prompt.** Everything in a plain Yjs document is available to anyone who holds the room ID, so hiding a panel in the interface does not hide its data. Roles are also written by the browser today (local inspection), so a candidate could claim the interviewer role. The interviewer's browser should fetch the guide separately, by question ID, and never write it to the room. Split each question into a public prompt file and a guide file, so the candidate's page never downloads the solution.

That prevents spoilers, not determined cheating, because the bank is public. For friends this is the right level. If stronger secrecy matters later, guides must move behind the server with a signed role token. The export should also drop private links: **27 links to claude.ai chats** appear in the generated question data (local inspection).

**Show the interviewer three things by default:** the current phase with time left, at most three behaviours to look for, and the next hint. Keep the solution, complexity, follow-ups and full rubric collapsed, and open the scorecard only at the end. Hints should run from general to specific once a candidate has been stuck for a few minutes ([Holloway](https://holloway.com/g/technical-recruiting-hiring/sections/hinting-and-helping-candidates-shine)). One tap should reveal a hint, log its time and strength, and place a marker on the replay. Karat's rubric uses the same low-effort idea: interviewers [tick observed behaviours](https://karat.com/interview-engineering-how-to-create-a-structured-rubric-for-technical-interviews/) rather than write summaries. No study was found on the ideal amount of guidance, so test this layout with one friend before extending it.

**Content will limit this feature before code does.** Local inspection of the bank shows where (three smaller types omitted):

| Type | Questions | With a solution | With follow-ups |
|---|---|---|---|
| Algorithms | 143 | 48 | 31 |
| Low-level design | 48 | 6 | 12 |
| Behavioural | 39 | 0 | 15 |
| Generative AI | 29 | 1 | 2 |
| Debugging | 11 | 11 | 1 |
| System design | 8 | 2 | 0 |
| AI-assisted coding | 6 | 1 | 2 |

Write one default guide per round type first. About ten templates, one per question type, give all 311 questions a usable interviewer panel, and question-specific hints can then be added to the ones you actually practise. AI can draft them, but mark drafts as unreviewed until you have checked them.

## Give each round its own clock, tools and rubric

A round should be a configuration, not a separate product: phases, tools, AI policy, guide template and scorecard. The AI policy must be explicit because it varies within a single company. Meta reportedly runs one AI-assisted coding round beside one traditional round ([Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding)), Google has confirmed a Gemini-based pilot ([Business Insider](https://finance.yahoo.com/sectors/technology/articles/asking-kid-math-test-without-151500986.html)), and Anthropic bars AI in live interviews unless told otherwise ([Anthropic](https://www.anthropic.com/candidate-ai-guidance)). Algorithm practice therefore stays the core. In a 67-person survey, **none of the 52 FAANG interviewers** said their company had moved away from algorithm questions ([interviewing.io](https://interviewing.io/blog/how-is-ai-changing-interview-processes-not-much-and-a-whole-lot)).

| Round | Suggested shape | Score 1–4 on |
|---|---|---|
| Algorithms, no AI | 45 min: clarify, approach, code, test, follow-up | Communication, problem solving, code, testing |
| AI coding, closed | 60 min on an existing repo: orient, fix a bug, add a feature, scale it | Codebase understanding, problem solving, AI judgement, verification, communication |
| AI coding, open | 60–75 min: scope, plan, build in slices, absorb a changed requirement | Scoping, decisions, steering the AI, code quality, communication |
| System design | 45 min on the board: requirements, API, high-level design, deep dives | Requirements, design, depth and trade-offs, communication |
| Behavioural | 5–6 questions with probes | Ownership, ambiguity, conflict, growth, scope |
| Low-level design | 35–60 min | Requirements, class design, working code, extensibility, testing |
| Debugging | 45–60 min | Method, root cause, fix and regression check, communication |

These shapes and scorecards are syntheses of published guides; no complete official rubric from Meta, Google or Amazon was found. Online assessments, project deep dives and take-homes can reuse the same configuration later.

**The two AI coding rounds test different things.** The closed version uses a multi-file project with failing tests, and the assistant can suggest but not edit, as reported for [Meta](https://www.hellointerview.com/blog/meta-ai-enabled-coding) and [Amazon](https://www.educative.io/interview/companies/amazon/ai-assisted-coding-interview). The open version starts from an ambiguous product request. Canva's published example is an [airport take-off and landing control system](https://canva.dev/blog/engineering/yes-you-can-use-ai-in-our-interviews), and its interviewers watch for candidates who [accept output wholesale or show off tools](https://www.canva.dev/blog/engineering/ai-interview-success/). Both can start with Python projects in the browser, since [pytest ships as a Pyodide package](https://pyodide.org/en/stable/usage/packages-in-pyodide.html). Record prompts, accepted suggestions and test runs, because they are the best feedback material the round produces.

**Behavioural practice needs your stories more than model answers.** The zero in the solution column is not the real problem. Add a story bank of eight to ten entries, each tagged by signal and scope, and give every question the same probe ladder: your part, alternatives, disagreement, evidence, and what you would change. Scope matters because one former Meta interviewer says senior candidates without team-level scope [do not pass at that level](https://interviewing.io/blog/how-software-engineering-behavioral-interviews-are-evaluated-meta).

## Let the AI join the call and read code on request

**Make the AI a visible participant, not a chat box.** It gets a tile, joins and leaves, and shows whether it is listening, speaking or waiting. Start with solo rooms, where one candidate talks to one AI. In friend rooms, begin with a silent co-pilot that privately suggests the next follow-up to the interviewer. This avoids mixing AI audio into a group call and makes an inexperienced friend a better interviewer.

**Send text, not screen video.** The best pattern found is a `get_code` tool that returns the current file and last output when the model needs them, as the open-source [Shadows interviewer](https://github.com/Tatsatbh/shadows) does. Push only events that matter: a run finished, a test failed, a long idle period, or five minutes left. The whiteboard can be summarised from its labels and arrows, with an image only after a major change. No published comparison of these approaches was found, but text is exact and keeps the model's context small.

**Silence is the hard part.** In a 20-person study of AI voice interviews, **85% raised problems with conversational flow or timing**, even at a reported latency near 300 ms ([arXiv](https://arxiv.org/html/2506.16542v1)). Voice models detect the end of speech; they do not know that someone is still coding. The app should decide when to speak: stay quiet while there is typing, check in once after 60 to 90 seconds without typing or speech, and offer a hint after two to three minutes. Those thresholds are starting points. Ship push-to-talk and an "I'm thinking" button in the first version.

| Option | Estimated cost, 45 min | Why choose it | Main risk |
|---|---|---|---|
| Gemini Live 1 | $0.40–0.77 cached; $3.78–8.31 uncached | Little server work; [0.55 s to first audio](https://artificialanalysis.ai/speech-to-speech) | [Proactive audio is always on](https://aistudio.google.com/docs/live-api/capabilities), so it may talk while you code |
| GPT-Realtime-2.1 | $1.93 cached; $20.86 uncached | The app can [decide exactly when it responds](https://developers.openai.com/api/docs/guides/realtime-conversations) | Cost if caching fails |
| Speech-to-text, Claude, text-to-speech | $0.49–1.43 cached | Strongest control over the interviewer's reasoning | An extra always-on process to run |

The estimates use published prices from [Google](https://aistudio.google.com/docs/pricing), [OpenAI](https://developers.openai.com/api/docs/pricing), [Deepgram](https://deepgram.com/pricing) and [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing). They assume 60 model turns and exclude some extras, so treat the voice-model figures as minimums.

**Trial the first two for one day before committing.** Use the same tool, the same nudge policy and one real 45-minute session on each, then compare unwanted interruptions and actual token bills. My lean is Gemini Live 1 on cost and simplicity, but if it talks through silent coding, GPT-Realtime-2.1's explicit control is worth the difference. Keep prompts, tools and scoring independent of the vendor so that switching stays cheap.

**Score after the call, with a separate model.** Give it the transcript, code versions, test results and hints used. Scoring one criterion at a time raised agreement with human raters to **0.621, against 0.316** for the best fine-tuned baseline, on 1,001 mini-interview answers ([arXiv](https://arxiv.org/html/2602.02360)). Require a quote or code line for every score, allow "not enough evidence", and take correctness from tests. This is good enough for practice feedback, not for predicting an offer.

**Spending needs its own protection.** The simple admin passcode is a reasonable choice for a personal dashboard. It should not guard anything that costs money, because its default value is in the source code (local inspection). Use a separate invite code or sign-in for voice, one active session per person, a monthly minute limit, and a server timer that ends the call. Vendor keys stay on the server, as [OpenAI requires](https://developers.openai.com/api/docs/guides/voice-webrtc.md). Use a paid Gemini tier for friends, because [free-tier content is used to improve Google's products](https://aistudio.google.com/docs/pricing). Ask everyone before saving a transcript, and do not keep raw audio by default.

## Fix durability first, then chase the 20x wins

"20 times faster" is achievable for specific actions, not for the whole product. The clearest case is the whiteboard. In a synthetic local test, dragging one shape on a 150-shape board generated **about 25 MB of sync updates per minute, against 0.14 MB** when only the changed element was sent, a reduction of roughly 180 times. The current approach also loses work, because two people drawing at once overwrite each other's whole scene.

| Problem today | Change | Expected effect |
|---|---|---|
| Rooms lost their contents once everyone left, because saving began after an async load | Wait for the load before accepting edits. This fix is in the working tree but not committed (local inspection) | Reopened rooms keep their work |
| Rooms are deleted 5 minutes after emptying, or at 90 minutes even if in use | Save a session record at the end; expire idle rooms after days, not minutes | History, replay and retries become possible |
| The server configuration declares no persistent disk (local inspection) | Attach a volume and back it up | Rooms should survive a redeploy |
| Anyone who knows a room ID can end that room (local inspection) | Require a host token | No accidental or hostile deletion |
| Public Judge0 returned 502 on 6 of 6 test runs from one machine | Run Python and JavaScript in the browser | No queue and no outside dependency |
| Whole whiteboard re-sent on every change | One entry per element, sent every 50–100 ms | About 180 times less traffic in the test |
| Home page ships 1.2 MB of compressed JavaScript | Load the room, editor and whiteboard only when opened | The largest first-load saving |

**Run code locally, but fix the lab's runner before reusing it.** Python in the browser is about 6.2 MB compressed on first use, then cached ([jsDelivr](https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.asm.wasm)). Pyodide, the project behind it, quotes [4 to 5 seconds to start and 3 to 5 times slower than native Python](https://pyodide.org/en/stable/project/roadmap.html). The bank currently loads an older version on the page's main thread (local inspection), so an infinite loop would freeze the tab. Move it to a web worker, stop runaway code by ending the worker, and begin loading when a coding room opens. JavaScript should run in a sandboxed worker.

Java and C++ can come later. A browser Java compiler exists at [about 6.7 MB](https://teavm.org/playground/compiler.wasm) but needs compatibility testing. C++ is [about 20 MB](https://cdn.jsdelivr.net/npm/@yowasp/clang@22.0.0-git20695-13/gen/llvm.core.wasm) with an experimental toolchain, so it belongs on a server. [Vercel Sandbox's free tier](https://vercel.com/docs/sandbox/pricing) allows 5,000 creations a month and pauses instead of charging. Do not host code execution on the 256 MB machine that runs the rooms.

**Replace the sync server's storage, but not in the same change.** `y-leveldb` was [archived in March 2026](https://github.com/yjs/y-leveldb), and the separate server package for `y-websocket` [describes itself as a development server](https://github.com/yjs/y-websocket-server). Hocuspocus 4 with SQLite is the smallest move, because it adds an authentication hook and keeps the current machine. It [needs Node 22 or later](https://registry.npmjs.org/@hocuspocus/server/latest), and the server image is on Node 20. Its documentation also describes the SQLite extension as [meant for local development](https://tiptap.dev/docs/hocuspocus/server/extensions/sqlite); that is acceptable for one small process with backups, but it is a judgement call. Cloudflare Durable Objects would cost less when idle, at the price of rewriting the server.

**Videos belong beside the question.** The bank already has the right pattern: 125 of its 661 Python drills link to an exact moment in a video (local inspection). Extend that to questions, and show the walkthrough after an attempt. For a channel page, fetch the video list at build time. The [channel feed](https://www.youtube.com/feeds/videos.xml?channel_id=UC_x5XG1OV2P6uZZ5FSM9Ttw) needs no key but returned only 15 entries in a sample check, so a full catalogue needs the YouTube API. Use click-to-load thumbnails: a placeholder weighs [about 3 KB, against 540 KB for the player](https://developer.chrome.com/docs/lighthouse/performance/third-party-facades). Avoid site-wide cross-origin isolation headers, which would probably block those embeds.

**Work in this order.** First, commit the persistence fix, add the volume and host token, and move code execution into the browser. Second, sync the whiteboard per element and split the home page bundle. Third, ship question import with the private guide panel and the default guides. Fourth, add session records, scorecards and retries. Fifth, run the voice trial, then add the AI coding rounds. Each step is useful alone, and voice comes late because it depends on reliable rooms, guides and scorecards.

Three habits keep it fast: a size limit on the home page bundle in the automated build, one two-browser test that covers import, edit, run and reconnect, and a dashboard of real timings for room join, first run and failed runs. The telemetry now in the working tree already stores daily totals without code, names or room IDs (local inspection), which is the right boundary to keep.

## Conclusion

The two projects are halves of one loop: the bank knows what to practise, and the room knows how it went. Neither currently remembers the result. A saved session that links question, hints, code, scores and next retry is therefore the most valuable new component, ahead of voice, because every later feature reads from it or writes to it.

It also makes the interviewer interchangeable. If a friend and an AI use the same guide and scorecard, their feedback can be compared, and disagreement between them becomes a cheap check on the AI's judgement. The open questions are practical: whether a voice model can stay quiet through 20 minutes of coding, what caching does to a real bill, and whether you will write the guides. One recorded session on each voice option and ten well-written guides would answer more than further research.
