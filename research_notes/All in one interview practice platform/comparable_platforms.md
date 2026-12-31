# Comparable interview-practice platforms and interviewer tools (checked 26 Dec 2026)

Source labels: **[V]** = vendor claim or vendor documentation. **[C]** = written by a competitor or affiliate (PracHub, Lodely, LeetCopilot), so useful for dated prices but biased on judgement. **[A]** = anecdotal. **[R]** = academic research. Pages were read through a summarising fetch tool, so check wording before quoting anything verbatim.

## 1. What is each product, what is distinctive, what does it cost, and what do users say?

### Takeaway
The market splits into content libraries (NeetCode, ByteByteGo, AlgoExpert, Design Gurus), human or peer mocks (interviewing.io, Exponent/Aced) and AI practice (Hello Interview, NeetCode voice mock, HackerRank). Hello Interview has the best-documented practice mechanics. Independent evidence on the quality of any product's AI feedback is very thin.

### Cited Findings

| Product | What it is / distinctive mechanic | Price | Praise and complaints |
|---|---|---|---|
| Hello Interview | Step-by-step Guided Practice plus a voice and whiteboard AI mock with a hire/no-hire report. 66 guided problems. | $47 / 1 month, $89 / year, $299 lifetime, shown against $59/$119/$399 list — [pricing [V]](https://www.hellointerview.com/pricing) | Praised for structure ([Trustpilot, only 3 reviews [A]](https://www.trustpilot.com/review/hellointerview.com)). A Blind user called its level expectations "pretty lenient" ([PracHub [C]](https://prachub.com/resources/hellointerview-review-2026)). |
| interviewing.io | Anonymous, voice-only mocks with senior FAANG-type interviewers; also a free AI Interviewer and a public replay library | Human mocks from $179; AI Interviewer free — [FAQ [V]](https://interviewing.io/faq) | Price is the recurring complaint in alternatives round-ups; one lists about $225 standard and $339 company-specific ([dev.to [C]](https://dev.to/alex_hunter_44f4c9ed6671e/is-interviewingio-worth-it-in-2025-an-honest-review-3ne5)) |
| Exponent, now **Aced** (incl. former Pramp) | Peer mocks with role swap; AI mocks and AI coach only in the top tier | Free: 5 peer mocks/month. Pro $79/mo or $149/yr. Expert (AI) $99/mo or $249/yr. Coaching $249/session. Checked 14 Oct 2026 — [PracHub [C]](https://prachub.com/resources/exponent-pricing) | Free and realistic, but peer quality is uneven and one reviewer estimated about 1 in 5 no-shows ([dev.to [C][A]](https://dev.to/alex_hunter_44f4c9ed6671e/is-pramp-worth-it-in-2026-my-review-after-23-sessions-19dj)) |
| NeetCode | Curated problem roadmap and videos; AI hints that do not give the answer; debugging shown as a side-by-side diff | $119/yr (auto-renew off by default), $297 lifetime — [Pro page [V]](https://neetcode.io/pro) | Voice mock with AI-scored debrief is capped at 3/day; refunds are rare ([PracHub [C]](https://prachub.com/resources/neetcode-pricing)) |
| LeetCode | Largest problem set; company tags sortable by frequency; timed company assessments; Ask Leet assistant (500 extra credits/month) | $35/mo or $159/yr, checked 14 Oct 2026 — [PracHub [C]](https://prachub.com/resources/leetcode-pricing) | Non-refundable, auto-renews (same source). No AI interviewer feature was found. |
| Design Gurus | "Grokking" text courses; a small AI coding mock allowance | $123/mo; $373/yr with 5 AI mocks; $1,149 lifetime with 7 AI mocks; human system design mock $159 — [PracHub, Oct 2026 [C]](https://prachub.com/resources/designgurus-pricing) | No refunds on courses (same source) |
| ByteByteGo | Illustrated system design reading; no practice console, mock or question bank | $189/yr or $499 lifetime — [PracHub, Oct 2026 [C]](https://prachub.com/resources/bytebytego-pricing) | Blind users call it superficial above SDE-2; no refunds (same source, [A]) |
| AlgoExpert | 160 problems with two-part videos, in-browser editor, peer-mock matching | $99/yr; $148 with SystemsExpert; $199 full bundle — [Lodely, Mar 2026 [C]](https://www.lodely.com/blog/algoexpert-pricing) | Few problems for the price; no behavioural prep or company guides (same source) |
| CodeSignal Learn | Courses with the Cosmo AI tutor. The "AI Interviewer" is an employer screening product. | Free; Cosmo+ $24.99/mo, third-party figure — [gappsy](https://gappsy.com/tools/codesignal/) | No individual mock-interview mode confirmed |
| HackerRank (candidates) | AI mock interviews by voice or chat; two free one-time mocks, then credits — [help centre [V]](https://hackerrank-community-knowledge-base.help.usepylon.com/articles/8988753946) | Paid tiers exist (Plus includes 3 AI mocks/month) — [plans [V]](https://hackerrank-community-knowledge-base.help.usepylon.com/articles/9054300007). Dollar price not found. | None found |
| CoderPad, Karat | Employer tools, not practice products; see section 3 | Not researched | Karat candidate reviews are mixed ([Glassdoor [A]](https://www.glassdoor.com/Interview/Karat-Interview-E1286154-RVW103659541.htm)) |

- Hello Interview **stopped human 1:1 mocks on 31 May 2026** and is now AI-only — [PracHub [C]](https://prachub.com/resources/hellointerview-review-2026). Not confirmed on a Hello Interview page, though its pricing page lists no human mocks ([pricing](https://www.hellointerview.com/pricing)).
- Hello Interview sends interview responses to third-party AI providers — [PracHub [C]](https://prachub.com/resources/hellointerview-review-2026).

**Open-source projects** (stars and last push from the GitHub API, 26 Dec 2026; none was run)
- [JadeAI](https://github.com/LingyiChen-AI/JadeAI): 2,063 stars, Apache-2.0, active. Resume builder with a mock interviewer attached.
- [Liftoff](https://github.com/Tameyer41/liftoff): 1,534 stars, MIT, last pushed Dec 2023, so stale.
- [IliaLarchenko/Interviewer](https://github.com/IliaLarchenko/Interviewer): 127 stars, Apache-2.0, last pushed Mar 2025. Runs with OpenAI, Hugging Face or local models.
- [fulloop-ai-agent](https://github.com/CoderCouple/fulloop-ai-agent): 40 stars, Apache-2.0, active. **Closest architectural match:** React + Monaco, whiteboard, coding / system design / resume rounds. Mock mode holds feedback to the end; Practice mode coaches live. Voice can be browser Web Speech, local Whisper + Kokoro, or ElevenLabs with daily caps. Scores quote evidence, and the overall score is computed in code, not by the model.
- [design-room](https://github.com/nirmata78/design-room): 1 star, MIT, active. **Best interviewer-behaviour spec found:** never names a component first, never says whether an answer is right, asks one question at a time; real clock with phase budgets; hint ladder that starts weakest and costs points; 9 dimensions scored 1-4, each needing a quote or timestamp; unprobed dimensions stay unscored; one drill per round; progress log drives the next pick.
- [SystemDesign.ai](https://github.com/ccd97/SystemDesign.ai): 12 stars, active, non-standard licence. Excalidraw desktop app with AI interviewer and AI judge.
- [codingprep](https://github.com/maciejszwalgin/codingprep): 7 stars, MIT. 132+ problems, code execution, voice mode.
- [intervyu](https://github.com/sahu-adarsh/intervyu): 21 stars, MIT. Voice interviews with live code evaluation.
- [Interviewa](https://github.com/sh78ba/Interviewa) (3 stars) and [GrillKit](https://github.com/Forkfield/grillkit) (13 stars): self-hosted, voice; check licences before reuse.

### Inferences
- **Borrow:** step gating plus a separate full mock (Hello Interview); hints that do not leak the answer (NeetCode); role swap (Pramp); interviewer behaviour rules (design-room); coach-now versus feedback-at-end modes (fulloop).
- **Skip:** a large original course library, a LeetCode-size problem set, stranger matching (friends avoid the no-show and quality problem), video avatars, and pay-per-mock credits.
- Open-source projects are more useful as prompt and architecture references than as bases to fork; most are tiny.

### Gaps
- Hello Interview's live prices ($89/$299) differ from October's ($95/$319 in PracHub) and from the list prices on its [practice page](https://www.hellointerview.com/practice/overview). Discounts appear to change often.
- LeetCode's own page returned 403 and AlgoExpert's did not render, so those prices are second-hand. One search summary gave AlgoExpert as $199/yr standalone, which conflicts with Lodely.
- Reddit and Hacker News evidence was sparse. Most "2026 review" pages are written by competitors.

## 2. How do Hello Interview and interviewing.io work, step by step?

### Takeaway
Hello Interview runs two distinct modes: a scaffolded walk-through with feedback after every step, and a 35-minute spoken whiteboard interview with feedback only afterwards on a synced replay. interviewing.io's human format is well documented; its AI interviewer's voice, code visibility and replay behaviour could not be verified.

### Cited Findings

**Hello Interview Guided Practice** — [practice overview [V]](https://www.hellointerview.com/practice/overview)
1. Choose a problem (34 system design, 8 low-level design, 12 AI-enabled coding, plus behavioural).
2. For system design, work in fixed order: requirements, entities, API, high-level design, deep dives. You diagram while explaining, and the AI reads the drawing.
3. Get rubric-based feedback immediately after each step.
4. Finish with takeaways and a peer comparison.
- Typical length: about 35 minutes for design, 45 for AI-enabled coding, 5 per behavioural question.
- **AI-enabled coding is graded on prompts, code review and final code.**

**Hello Interview Live Practice (AI mock)** — [live page [V]](https://www.hellointerview.com/live)
1. Pick an interviewer (Tim, Maya or Alex) and target level, then a problem or "surprise me".
2. Lead a 35-minute interview aloud on a shared whiteboard. The AI hears you, reads the board and asks follow-ups. No code editor is described on this page.
3. Get hire/no-hire at your level with a confidence level, and ratings in four areas: problem navigation, solution design, technical excellence, communication.
4. Replay with **board, transcript and audio synced**. Coaching points sit on the timeline, quote what you said and explain the fix.
- Costs $12.50 for one, down to $9.58 each in a six-pack.
- Claims calibration against 10,000+ human-led mocks; no accuracy figures or scoring criteria are published there.
- Testimonials praise that it withholds answers and does not over-talk.

**interviewing.io human mocks**
- Anonymous, audio and chat, no video, CoderPad-style editor; you can unmask afterwards — [home page [V]](https://interviewing.io/).
- Interviewers have rated candidates 1-4 on technical ability, problem solving and communication, plus hire/no-hire — [readiness study [V]](https://interviewing.io/blog/how-know-ready-interview-faang).
- The public replay library filters by company, focus, level, language and topic — [mocks [V]](https://interviewing.io/mocks).
- Its replayable whiteboard embeds **Excalidraw**, sends changes over WebSockets, stores each element change with a timestamp, and rebuilds any moment by filtering on time and calling `updateScene` — [engineering post, about 2022 [V]](https://interviewing.io/blog/building-interviewing-ios-collaborative-replayable-whiteboard).

**interviewing.io AI Interviewer**
- Covers coding and system design, gives detailed feedback at the end, and offers 200+ *Beyond Cracking the Coding Interview* problems free — [home page [V]](https://interviewing.io/).
- The company positions it for beginners or for brushing up **before** a human mock — [FAQ [V]](https://interviewing.io/faq).

**What research says about AI interviewers**
- 20 students each did one 50-minute voice interview; the system captured code every 3 seconds — [arXiv 2506.16542 [R]](https://arxiv.org/html/2506.16542v1).
  - 80% found it realistic and 80% useful.
  - 60% said the lack of human judgement reduced anxiety.
  - **85% reported problems with conversational flow and timing**, despite a reported average latency near 300 ms.
  - 55% wanted more visual or interactive features such as running code; 45% wanted personalisation.
- In a 17-student study, many worried the AI was too positive. They wanted feedback on pauses, filler words and the balance of thinking, talking and coding. The authors recommend non-sycophantic, adjustable personas — [arXiv 2507.14418 [R]](https://arxiv.org/html/2507.14418v1).
- Both studies measured perceptions, not interview outcomes.

### Inferences
- Turn-taking matters more than raw latency. A candidate thinking silently while coding is normal, so the AI should tolerate silence and offer push-to-talk or an "I'm thinking" control.
- A code snapshot on change or every few seconds is enough for the AI to "see" the code; screen video is unnecessary.
- Because a Yjs room already emits timestamped changes, a synced replay is a natural fit. This is a design inference, not tested.

### Gaps
- **Not verified for interviewing.io's AI Interviewer:** voice versus text, whether it reads code live, and whether sessions can be replayed. Its app page showed no content without signing in.
- Hello Interview's FAQ answers on recording, credit expiry and accuracy were not in the page text.

## 3. What do interviewer tools show privately, and how do they avoid overload?

### Takeaway
The shared pattern is one private pane beside the candidate's view, holding guide or solution, hints, follow-ups and notes, with detail collapsed or tabbed. The most useful specific ideas are CoderPad's staged candidate instructions, HackerRank's collapsible Guidelines tab, and Karat's tick-the-observed-behaviour rubric.

### Cited Findings

| Tool | Private to interviewer | Load-reducing mechanic |
|---|---|---|
| CoderPad | Title, difficulty, internal description, one Interview Guide/Solution note — [question docs [V]](https://coderpad.io/resources/docs/interview/question-bank/creating-and-editing-a-question/) | Up to five follow-on parts, **each with its own "visible to candidate" toggle that can be flipped live** |
| CoderPad notes | Markdown notes hidden from the candidate, visible to the organisation by default — [notes docs [V]](https://coderpad.io/resources/docs/interview/pads/private-interviewer-notes/) | Notes share a tabbed pane with Program Output; "+ Add Rubric" loads a template into the notes |
| HackerRank | Hints, solution code, complexity analysis, follow-up questions — [guidelines [V]](https://hackerrank-knowledge-base.help.usepylon.com/articles/1982891156-recommended-questions-and-interviewer%E2%80%99s-guidelines) | **Description and Guidelines tabs; Guidelines sections are collapsible** |
| HackerRank scorecard | Private from candidate and other interviewers; auto-saved — [scorecards [V]](https://hackerrank-knowledge-base.help.usepylon.com/articles/9842091173) | Alerts only on meaningful clusters of suspicious activity ([intro [V]](https://hackerrank-knowledge-base.help.usepylon.com/articles/9059560249-introduction-to-hackerrank-interviews)) |
| Codility | Optional interviewer-only hints section to introduce the task, tip the candidate and review solutions — [hints article, via search extract [V]](https://support.codility.com/hc/en-us/articles/23944423998353-Introducing-Interview-Hints-in-exclusive-content) | Not described |
| CodeSignal | Per-question keystroke replay, scores, and feedback notes in the IDE — [review article, via search extract [V]](https://support.codesignal.com/hc/en-us/articles/1500006402222-Reviewing-a-candidate-s-completed-interview-session) | Zoomable replay for long sessions |
| Karat | Structured rubric of observable behaviours — [rubric article, 2021 [V]](https://karat.com/interview-engineering-how-to-create-a-structured-rubric-for-technical-interviews/) | Interviewer **ticks the behaviour seen** instead of writing a summary; anything off the rubric is noise |

- CoderPad Playback has a scrubber at 1x-8x, yellow dots for external pastes, orange dots for time away from the pad, and a summary with talk time and time per tab — [playback docs [V]](https://coderpad.io/resources/docs/interview/pads/playback-mode/).
- CoderPad's **Focus Time** gives candidates a few minutes to think at the start — [live pad guide [V]](https://coderpad.io/resources/docs/interview/quick-start-guides/interviewers/live-interview-pads/).
- Pramp gives the peer interviewer the question, hints, solution and a feedback form, so an untrained peer can run the session — [dev.to [C]](https://dev.to/alex_hunter_44f4c9ed6671e/is-pramp-worth-it-in-2026-my-review-after-23-sessions-19dj).
- Karat's AI-era rubric scores code productivity, codebase navigation, problem solving, and AI proficiency (prompting, and evaluating AI output). It says not to reward or penalise AI use itself, to score only observed behaviour, and to treat uncritical acceptance of AI output as a red flag — [Karat [V]](https://karat.com/resource/human-ai-technical-interview-rubrics/).

### Inferences
- Suggested private panel for a friend acting as interviewer:
  1. **Now:** current phase, time left, one suggested next question.
  2. **Look for:** 3-5 tickable behaviours.
  3. **Hints:** ladder revealed one at a time; log which was used.
  4. **Solution and complexity:** collapsed by default.
  5. **Notes:** timestamped with one key, linking to replay.
- Put follow-ups behind a "Reveal to candidate" action, as CoderPad does.
- These private fields must not go in a map synced to every peer: hiding them only in the UI would leave them readable in the candidate's browser.
- Paste and tab-away policing is of low value among friends. Reuse the events as replay markers.

### Gaps
- No vendor page explains cognitive-load design directly; the third column is interpretation of documented behaviour.
- No public documentation was found of Karat's or interviewing.io's interviewer screen.
- Whether interviewers can see the candidate's AI chat live in HackerRank or CodeSignal was not confirmed. CodeSignal's guide returned 403.

## 4. What practice loops exist, and do they work?

### Takeaway
Self-testing and spacing have strong general evidence, but no source showed that spaced repetition, weakness tracking or a readiness score improves interview results. The interview-specific evidence is correlational: more mock interviews go with higher pass rates.

### Cited Findings
- **Spacing and self-testing:** a 2013 review rated practice testing and distributed practice the two "high utility" techniques of ten — [Duke record [R]](https://scholars.duke.edu/publication/954654). A 2021 meta-analysis (242 studies) also ranked them most effective — [Frontiers [R]](https://www.doi.org/10.3389/feduc.2021.581216).
- **In programming courses the effect is smaller and less certain:** one large Python course linked more spaced study days to 2.25% higher final exam scores, correlationally — [NSF repository, via search extract [R]](https://par.nsf.gov/servlets/purl/10544324). A nine-course STEM study could not clearly establish that spacing benefits generalise — [IJ STEM Education, via search extract [R]](https://link.springer.com/article/10.1186/s40594-024-00468-5).
- **Mock count (vendor data):** predicted chance of passing a Google phone screen was 69% after 2 mocks and 76% after 3. With 5+ real interviews versus 1-4, it was 81% vs 65% at Amazon and 71% vs 40% at Facebook. Survey regression, 158-171 respondents at Google and Amazon — [interviewing.io [V]](https://interviewing.io/blog/how-know-ready-interview-faang).
- The "almost 2X as likely to pass after five" claim comes from the same company, which sells mocks; selection effects are likely — [interviewing.io [V]](https://interviewing.io/blog/technical-interview-practice-gap).
- **One session is a poor signal:** only about 20% of interviewees performed consistently from interview to interview — [interviewing.io [V]](https://interviewing.io/blog/after-a-lot-more-data-technical-interview-performance-really-is-kind-of-arbitrary).
- **Spaced repetition lives mostly in add-ons:** [LeetSRS](https://github.com/mattcdrake/LeetSRS) (browser extension using TS-FSRS, MIT, active) and [leetsolv](https://github.com/eannchen/leetsolv) (SM-2 command-line tool, 131 stars, MIT). NeetCode's Pro page mentions none — [NeetCode](https://neetcode.io/pro).
- **Weakness loops:** design-room logs one drill per round and treats a drill left undone three times as too big — [README](https://github.com/nirmata78/design-room). fulloop generates drills from past reports — [README](https://github.com/CoderCouple/fulloop-ai-agent).
- **Replay:** offered by Hello Interview, interviewing.io, CoderPad and CodeSignal (sections 2-3). No study of its effect on learning was found.

### Inferences
- Use an existing FSRS library over the current question bank. Let the interview result set the rating (solved unaided / with hints / not solved) rather than asking the user to self-rate.
- Show "coverage and trend", for example the last five scores per dimension, not a single "82% ready" number that nothing validates.
- Count mocks completed with a goal of about five, labelled as a rule of thumb.
- End every session with one drill and one scheduled retry.

### Gaps
- No randomised trial was found for spaced repetition in coding-interview prep.
- No validated readiness score was found in any product.

## 5. What gap is unfilled for one person practising with friends plus AI?

### Takeaway
No reviewed product was found to combine a friend-run room, an AI interviewer in that same room, private interviewer guidance and one shared history across coding, system design, AI-assisted coding and behavioural rounds. This is an inference from the products reviewed, not proof that none exists.

### Cited Findings
- Hello Interview covers the most round types but is AI-only, and shared logins can lead to termination — [PracHub [C]](https://prachub.com/resources/hellointerview-review-2026).
- Peer mocks are capped at five a month on Aced's free tier, and its AI mocks are a separate, higher tier — [PracHub [C]](https://prachub.com/resources/exponent-pricing).
- CoderPad and HackerRank have strong private interviewer panes but are employer tools (section 3).
- fulloop spans several rounds and is open source; its README does not describe multi-person rooms — [fulloop](https://github.com/CoderCouple/fulloop-ai-agent).
- A dedicated AI-enabled coding track exists at Hello Interview (12 problems) — [practice overview [V]](https://www.hellointerview.com/practice/overview). Karat also runs live human-led interviews where candidates are expected to use an AI assistant — [Karat FAQ [V]](https://customer-operations.zendesk.com/hc/en-us/articles/40486716461079-Karat-NextGen-Interview-Candidate-Prep-Guide-FAQ).

### Inferences
**Unfilled combination, in likely order of value**
1. **Interchangeable interviewer:** the same room, question and rubric whether a friend or an AI interviews, so scores are comparable.
2. **AI as co-pilot to the friend:** it suggests the next follow-up privately and drafts feedback, making an inexperienced friend a usable interviewer.
3. **Solo-to-friend ladder:** guided steps, then AI mock, then friend mock on a sibling question.
4. **One replay and one weakness log** across all round types and both interviewer kinds.
5. **Question bank to room in one click**, with solution and rubric going only to the interviewer.

**Borrow first:** private guide panel with staged reveal; per-step guided mode; evidence-quoted scorecard; synced replay; strict AI persona with hint ladder; spaced retries.

**Skip or defer:** hire probability or readiness percentage; stranger matching; talking-head video; anti-cheat; large original courses; credits and billing.

**Main risks:** awkward voice turn-taking, over-kind AI scoring, and per-minute voice cost once friends use it. Daily caps (NeetCode, fulloop) and bring-your-own keys (fulloop) are precedents.

### Gaps
- Coverage was broad, not exhaustive; a small product with this combination may exist.
- No user survey was found on demand for friend-plus-AI practice.
- Voice API costs were outside this scope.
