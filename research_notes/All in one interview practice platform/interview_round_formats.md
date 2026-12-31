# Interview Round Formats for Software Engineers (new-grad to mid-level, US, December 2026)

**Evidence labels used below**
- **[CONFIRMED]** the company's own page, or a named spokesperson quoted in the press
- **[REPORTED]** press on internal documents, or prep-site write-ups
- **[ANECDOTAL]** candidate reports
- **[SNIPPET]** seen only as a search-result summary; the page itself was not opened

Several main sources sell interview prep or interview tooling: interviewing.io, Hello Interview, Educative, AlgoMonster, Exponent/Aced, Karat, CoderPad. Most "rubrics" online are reconstructions, not leaked or published company rubrics.

## 1. AI-assisted coding interviews: who runs them, and in what format?

### Takeaway
AI-assisted rounds are real and company-confirmed at Canva, Amazon (online assessment only), Google (pilot), Meta (pilot, via CoderPad) and Coinbase. They usually replace one round and leave a no-AI coding round in place. Two families exist: **closed-ended** (existing multi-file repo, tests, bug then feature then optimise: Meta, Google, Amazon) and **open-ended** (ambiguous build with your own tools: Canva, Shopify, Elicit).

### Cited Findings

**Company status table**

| Company | Status | Family | Length | Tools | Source |
|---|---|---|---|---|---|
| Meta | Pilot confirmed through CoderPad's post quoting Meta staff; details REPORTED | Closed | 60 min | CoderPad, built-in chat, choice of models; AI cannot edit files | [CoderPad](https://coderpad.io/blog/hiring-developers/ai-in-the-interview-is-not-cheating-it-is-the-job-according-to-meta/), [Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding) |
| Google | Pilot CONFIRMED (VP recruiting quoted) | Closed | About 60 min, REPORTED only | Gemini only | [Business Insider via Yahoo](https://finance.yahoo.com/sectors/technology/articles/asking-kid-math-test-without-151500986.html), [Educative](https://www.educative.io/interview/companies/google/ai-assisted-coding-interview) |
| Amazon | CONFIRMED for the SDE technical assessment; not a live round | Closed | About 60 min for the repo part, REPORTED | Built-in assistant only | [About Amazon](https://www.aboutamazon.com/news/workplace/artificial-intelligence-resume-jobs-hiring-amazon), [Educative](https://www.educative.io/interview/companies/amazon/ai-assisted-coding-interview) |
| Canva | CONFIRMED; AI use expected | Open | Not published | Candidate's own (Copilot, Cursor, Claude) | [Canva](https://canva.dev/blog/engineering/yes-you-can-use-ai-in-our-interviews) |
| Shopify | Executive statements; format ANECDOTAL | Open, pair programming | 70-75 min, ANECDOTAL | Candidate's own IDE and AI | [AlgoMonster](https://algo.monster/ai-coding-interview/shopify) |
| Coinbase | Company blog exists (page blocked; read via third-party summary) | Closed, existing repo | Not found | Not found | [Summary](https://scrapbox.io/ohbarye/Interviewing_Engineers_in_the_AI_Era:_Lessons_from_a_Year_of_Rebuilding), [original, 403](https://www.coinbase.com/blog/interviewing-engineers-in-the-ai-era-lessons-from-a-year-of-rebuilding) |
| LinkedIn | Company confirms only that *some* roles include AI; round details ANECDOTAL | Multi-part problem | Not found | CoderPad, read-only chat sidebar | [LinkedIn policy](https://careers.linkedin.com/Howwehire/ai-usage), [AlgoMonster](https://algo.monster/ai-coding-interview) |
| Stripe | Conflicting: no published candidate AI policy per Educative; a separate AI round is REPORTED | Unclear | Not found | Not found | [Educative](https://www.educative.io/interview/companies/stripe/debugging-interview), [AlgoMonster](https://algo.monster/ai-coding-interview) |
| Microsoft | ANECDOTAL, "not fully rolled out" | Unclear | Not found | Not found | [AlgoMonster](https://algo.monster/ai-coding-interview) |
| Rippling | ANECDOTAL (a candidate reported rejection for "using too much AI") | Unclear | Not found | Not found | [AlgoMonster](https://algo.monster/ai-coding-interview) |
| Anthropic | CONFIRMED default: no AI in live interviews or take-homes unless told otherwise | n/a | n/a | n/a | [Anthropic](https://www.anthropic.com/candidate-ai-guidance) |

**Meta detail (REPORTED unless noted)**
- Rolling out since October 2025. One of two onsite coding rounds; the other stays traditional with no AI — [Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding)
- Three phases on one multi-file codebase: (1) fix a usually non-algorithmic bug, (2) implement the main feature or algorithm (author estimates 120+ lines), (3) optimise when larger test inputs break the first solution — [Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding)
- Timing: 5-6 min orientation; about 30-40 min left for implementation and optimisation — [Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding)
- Four dimensions attributed to Meta (no public Meta document found): problem solving, code quality, verification, communication — [Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding)
- Interviewing.io says Meta's materials call AI use optional with no bearing on the outcome; its author disputes that in practice — [interviewing.io](https://interviewing.io/blog/how-to-use-ai-in-meta-s-ai-assisted-coding-interview-with-real-prompts-and-examples)
- Level coverage conflicts: E5-E7 and M2 per [Hello Interview](https://www.hellointerview.com/blog/meta-ai-enabled-coding); "all SWE roles" and "back-end and ops-focused roles" both appear in [interviewing.io](https://interviewing.io/blog/how-to-use-ai-in-meta-s-ai-assisted-coding-interview-with-real-prompts-and-examples)

**Google detail**
- CONFIRMED: Google is "rolling out a pilot for software engineering interviews" (Brian Ong, VP of recruiting); assistant is Gemini. From an internal document: starts H2 2026, junior and mid-level, select US areas; the "code comprehension" round asks candidates to read, debug and optimise an existing codebase; assessed on "AI fluency, including prompt engineering, output validation and debugging skills" — [Business Insider via Yahoo, May 2026](https://finance.yahoo.com/sectors/technology/articles/asking-kid-math-test-without-151500986.html)
- REPORTED, same reform: the Googleyness and Leadership round gains a technical design discussion of past work; junior candidates get an open-ended engineering round instead of one traditional technical round (no source cited for the last item) — [Aced via Northeastern](https://careers.northeastern.edu/blog/2026/05/13/googles-ai-assisted-coding-interview-2026-guide/)
- Still a pilot as of 10 December 2026; algorithm rounds stay AI-free — [Educative](https://www.educative.io/interview/companies/google/ai-assisted-coding-interview)

**Amazon detail**
- CONFIRMED (22 January 2026): reworked SDE assessments so candidates work "with an interactive AI assistant" on a real coding platform — [About Amazon](https://www.aboutamazon.com/news/workplace/artificial-intelligence-resume-jobs-hiring-amazon)
- REPORTED: one classic algorithm problem, then an unfamiliar multi-file repo with failing visible and hidden tests. The assistant suggests but cannot edit; some instructions forbid asking it to solve the whole problem — [Educative](https://www.educative.io/interview/companies/amazon/ai-assisted-coding-interview). One source gives 40 min + 60 min — [AlgoMonster](https://algo.monster/ai-coding-interview)
- Rollout is uneven: some SDE II candidates still get two algorithm problems and no AI — [Educative](https://www.educative.io/interview/companies/amazon/ai-assisted-coding-interview). Amazon's own [SDE II](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii) and [new-grad](https://atoz.amazon/en-us/jobs/hiring-process/online-assessment/university/software-development-engineer) prep pages do not mention AI at all

**Open-ended rounds**
- Canva (June 2025) replaced its computer science fundamentals screen for backend and frontend with ambiguous product problems a single prompt cannot solve. Example: "Build a control system for managing aircraft takeoffs and landings at a busy airport." — [Canva](https://canva.dev/blog/engineering/yes-you-can-use-ai-in-our-interviews)
- Canva's interviewer guide (October 2025) names three criteria: engineering problem-solving; technical depth and ownership; AI collaboration effectiveness — [Canva](https://www.canva.dev/blog/engineering/ai-interview-success/)
- Canva's named failure patterns: "AI Showcase" (demoing tools), "Feature Marathon" (rushing features by accepting output), "Hands-Off" (AI as complete solution generator) — [Canva](https://www.canva.dev/blog/engineering/ai-interview-success/)
- Elicit: implement a spec on your own machine with any tools; finishing is not required. Rubric: prioritisation, decision quality, spotting risk (assume or check), steering the AI, productive workflow, code quality. A strong candidate may spend about 10 min reading and planning — [Elicit](https://elicit.com/blog/engineering-interviews-in-the-era-of-agents)
- Shopify: candidates should critique generated code and fix small bugs by hand rather than re-prompt — [AlgoMonster, paraphrasing the head of engineering](https://algo.monster/ai-coding-interview/shopify)

**Coinbase (via summary of its blog)**
- Turning AI on for existing questions let AI solve them, so problems were redesigned around debugging, code review and rollback in existing repos — [Summary](https://scrapbox.io/ohbarye/Interviewing_Engineers_in_the_AI_Era:_Lessons_from_a_Year_of_Rebuilding)
- AI fluency has three dimensions: usage, application, understanding limits. It is assessed in every round, including behavioural — [Summary](https://scrapbox.io/ohbarye/Interviewing_Engineers_in_the_AI_Era:_Lessons_from_a_Year_of_Rebuilding)
- Ratings are Above, At or Below Threshold (REPORTED) — [AlgoMonster](https://algo.monster/ai-coding-interview)
- Questions are reviewed quarterly because they go stale as models improve — [Summary](https://scrapbox.io/ohbarye/Interviewing_Engineers_in_the_AI_Era:_Lessons_from_a_Year_of_Rebuilding)

**Unreliable source to avoid**
- A widely ranked "AI Tool Policy Tracker" lists Meta as prohibiting AI and Anthropic as allowing it — [techinterview.org](https://www.techinterview.org/post/3233474911/ai-tool-policy-tracker-tech-companies-2026/). Contradicted by [CoderPad/Meta](https://coderpad.io/blog/hiring-developers/ai-in-the-interview-is-not-cheating-it-is-the-job-according-to-meta/) and [Anthropic](https://www.anthropic.com/candidate-ai-guidance).

### Inferences

**Template A: AI-assisted, closed-ended (60 min)**

| Phase | Min | Candidate does | Interviewer looks for |
|---|---|---|---|
| Orient | 0-6 | Reads files, runs tests, says what the system does | Reads before editing or prompting |
| Fix the bug | 6-18 | Hypothesis, smallest fix, rerun suite | Root cause, not symptom; can do it without AI |
| Build the feature | 18-40 | States approach first, delegates bounded pieces, reviews each | Approach is the candidate's; can explain any line |
| Scale it | 40-54 | Uses the failing large test to diagnose complexity | Links data size to algorithm choice |
| Wrap | 54-60 | Names risks, untested paths, next steps | Honest account of what was and was not verified |

- Strong: states the approach before prompting; rejects or corrects a suggestion with a reason; runs tests after every accepted change.
- Weak: "solve this" prompts; pastes code they cannot explain; re-prompts for a one-line fix.
- Follow-ups: "Walk me through this block." "What did you reject, and why?" "What would break this at 100 times the input?"

**Template B: AI-assisted, open-ended (60-75 min)**

| Phase | Min | Candidate does | Interviewer looks for |
|---|---|---|---|
| Scope | 0-10 | Questions, assumptions, what is cut | Prioritisation; surfaces gaps in the spec |
| Plan | 10-15 | Sketches structure and first slice | A slice that can be demonstrated |
| Build in slices | 15-50 | Delegates, reviews, runs | Controls the tool; small diffs |
| Change request | 50-60 | Interviewer adds or changes one requirement | Design absorbs change |
| Review | 60-75 | Trade-offs, production gaps | Ownership |

- An assistant in the practice tool that is suggest-only, logs its prompts and has a visible test runner would match the reported Meta, Amazon and LinkedIn setups.
- Prompt history is valuable feedback data. No source describes companies formally scoring it.

### Gaps
- No official Meta page with a rubric was found.
- No reliable evidence found for DoorDash or Uber AI rounds.
- The Coinbase post returned 403; details rest on a Japanese-language summary.
- Google has not published the platform, languages, exact length or scoring.

## 2. How common are the other rounds, and how has AI changed them?

### Takeaway
Algorithm rounds have not gone away: they are stable while AI rounds are added on top. Most US companies in Karat's survey still ban AI in interviews. The main changes are a move to live formats, more probing follow-ups, modified questions, and design or project discussion moving down to mid-level and junior candidates.

### Cited Findings

**Prevalence**
- [SNIPPET] 59,738 interview reports across 639 companies: algorithm questions in 30.2% of reports in Q1 2025 and 30.5% in Q3 2026; AI mentions rose from 1.6% to 7.2%; companies kept the coding screen and added AI — [Interview Query](https://www.interviewquery.com/p/ai-in-technical-interviews-2026-data). Page returned 429, so methodology is unverified; mentions in reports are not the same as share of companies.
- Karat, 400 engineering leaders (US, India, China): 62% prohibit AI in technical interviews; US only: 38% allow AI, 79% use live technical interviews, 63% automated code tests, 45% take-homes; 71% say AI makes skills harder to assess — [Karat](https://karat.com/engineering-interview-trends-2026/). Vendor survey.
- interviewing.io survey (67 respondents, 52 FAANG, updated October 2025): 0 of 52 said their company had moved away from algorithm questions; 58% changed the kinds of questions; 21% made them deliberately harder; 67% of startup respondents reported meaningful change against 0% at FAANG — [interviewing.io](https://interviewing.io/blog/how-is-ai-changing-interview-processes-not-much-and-a-whole-lot)
- CoderPad says 20-30% of its customers use AI in interviews — [interviewing.io](https://interviewing.io/blog/how-is-ai-changing-interview-processes-not-much-and-a-whole-lot)
- 81% of FAANG interviewers suspect candidates of cheating with AI; responses include probing follow-ups, modified questions, and asking candidates to explain reasoning — [interviewing.io](https://interviewing.io/blog/how-is-ai-changing-interview-processes-not-much-and-a-whole-lot)

**Online assessment (OA)**
- Amazon SDE II, CONFIRMED: 90 min for two coding questions, 20 min systems design scenarios, 8 min Work Style Survey — [Amazon](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii)
- Amazon new-grad, CONFIRMED: coding about 70 min, workstyles about 15, work simulation about 60, feedback survey about 5; interns get no work simulation — [Amazon](https://atoz.amazon/en-us/jobs/hiring-process/online-assessment/university/software-development-engineer)

**Live loop**
- Amazon SDE II, CONFIRMED: four 55-min interviews; each interviewer typically asks 2-3 behavioural questions; at least one system design question; syntactically correct code, no pseudocode — [Amazon](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii)

**Low-level design (LLD) / machine coding**
- Two variants: a roughly 35-min core with class outline and pseudocode — [Hello Interview](https://www.hellointerview.com/learn/low-level-design/in-a-hurry/delivery); or a runnable program, with Uber's version reported at 60 min [SNIPPET] — [Educative](https://www.educative.io/interview/companies/uber/low-level-design-interview), and others at about 90 min [SNIPPET] — [HackerNoon](https://hackernoon.com/how-to-master-machine-codinglld-round-resources-and-tools)

**Debugging**
- Stripe "Bug Bash" (REPORTED): about 1 hour, own IDE, unfamiliar open-source library with failing tests, no AI. Judged on systematic method, narration and ruling out hypotheses — [Educative](https://www.educative.io/interview/companies/stripe/debugging-interview)

**System design**
- Coinbase judged classic prompts such as a URL shortener to be mostly memorised knowledge, and is piloting AI-assisted design — [Summary](https://scrapbox.io/ohbarye/Interviewing_Engineers_in_the_AI_Era:_Lessons_from_a_Year_of_Rebuilding)

**Hiring manager / project deep dive**
- Ashby: 30-45 min on one project the candidate led; assesses scoping, architecture, decisions and trade-offs, business context, lessons, timelines, communication — [Ashby](https://www.ashbyhq.com/resources/engineer-past-projects-deep-dive)
- Ashby is less interested in mostly CRUD work, unreleased projects, and pure coordination work — [Ashby](https://www.ashbyhq.com/resources/engineer-past-projects-deep-dive)

**Take-home**
- Startups are dropping algorithmic take-homes in favour of project-based ones; take-homes are much more common at startups than FAANG — [interviewing.io](https://interviewing.io/blog/how-is-ai-changing-interview-processes-not-much-and-a-whole-lot)
- Karat says take-homes and automated tests lose signal fastest under AI — [Karat](https://karat.com/engineering-interview-trends-2026/) (Karat sells live interviews)

**AI fluency questions**
- Coinbase asks for concrete examples of AI use in behavioural rounds — [Summary](https://scrapbox.io/ohbarye/Interviewing_Engineers_in_the_AI_Era:_Lessons_from_a_Year_of_Rebuilding)

### Inferences
- Priority order for a new-grad to mid-level practice platform: (1) algorithms with no AI, (2) behavioural, (3) AI-assisted closed-ended, (4) system design, (5) LLD, (6) debugging, (7) project deep dive, (8) AI-assisted open-ended, (9) OA simulation. This is a judgement from the evidence, not a measured ranking.
- AI fluency works better as a tag or question set across rounds than as its own round, matching Coinbase's design.
- A round should have an explicit AI policy switch (none / built-in assistant / own tools), because policy varies by round inside the same company.

### Gaps
- No representative survey of round frequency by level was found.
- Little company-confirmed data on take-home length or hiring-manager rounds at large companies.

## 3. What do published rubrics say, and which dimensions recur?

### Takeaway
Coding rounds converge on four dimensions: communication, problem solving, technical competency, testing. AI rounds add judgement over AI output. Behavioural rounds score signals such as ownership, ambiguity and conflict, with **scope** deciding level. Structured rubrics with fixed questions and anchored scores have the best research support.

### Cited Findings

**Research on structure**
- Structured interviews have the top mean validity at .42 in Sackett et al. (2022); cognitive ability fell from .51 to .31 in the same revision — [Sackett et al. 2023](https://www.cambridge.org/core/product/A20984B138319E3D432E643978BF026D/core-reader)
- Higher structure is associated with higher validity, rater reliability and agreement. Practice: the same lead questions and probes for everyone, benchmarks, individual ratings before group discussion — [US Office of Personnel Management](https://www.opm.gov/policy-data-oversight/assessment-and-selection/other-assessment-methods/structured-interviews/)
- Google re:Work: attributes are role-related knowledge, problem solving, leadership; behavioural and hypothetical questions; four levels (outstanding, solid, borderline, poor) with examples; ready-made kits save 40 min per interview on average — [Google re:Work](https://rework.withgoogle.com/intl/en/guides/a-guide-to-structured-interviewing-for-better-hiring-practices)

**Coding**
- Four dimensions with bands from strong hire to strong no hire — [Tech Interview Handbook](https://www.techinterviewhandbook.org/coding-interview-rubrics/):
  - *Communication:* clarifies, explains approach and trade-offs, talks while coding. Weak: jumps into code, goes silent.
  - *Problem solving:* systematic, optimised, correct complexity, **no major hints**. Strong hire also has time for alternatives and follow-ups.
  - *Technical competency:* turns the approach into clean working code with few bugs.
  - *Testing:* typical and corner cases, finds own bugs. Weak: declares done with obvious bugs.
- Google's rubric as reported by a prep site: algorithms, coding, communication, problem solving, each 1-4; an algorithms score of 2 includes needing guidance from the interviewer — [Aced/Exponent](https://www.aced.io/blog/google-coding-interview-rubric)
- interviewing.io mocks rate technical ability, problem solving and communication 1-4, plus hire/no-hire — [interviewing.io](https://interviewing.io/blog/how-know-ready-interview-faang)
- Amazon, CONFIRMED: scalable, robust, well-tested code; check edge cases and bad input — [Amazon](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii)

**System design**
- Amazon, CONFIRMED objectives: practicality, accuracy, efficiency, reliability, optimisation, scalability — [Amazon](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii)
- By level: a mid-level candidate leads requirements, API, schema and high-level design, with fundamentals probed directly and limited depth; a senior shows depth in about two areas and flags limits in their own design — [Hello Interview](https://www.hellointerview.com/blog/the-system-design-interview-what-is-expected-at-each-level)

**LLD**
- Six criteria: it works, handles errors, one job per class, reads clearly, easy to change, tested — [Design Gurus](https://www.designgurus.io/course-play/grokking-the-low-level-design-interview/doc/how-the-round-is-graded)
- Extension questions by level: junior few or none; mid-level one or two small ones; senior several in a row — [Hello Interview](https://www.hellointerview.com/learn/low-level-design/in-a-hurry/delivery)

**Behavioural**
- Eight areas described by a former Meta interviewer: motivation, proactivity, unstructured environment, perseverance, conflict resolution, empathy, growth, communication — [interviewing.io](https://interviewing.io/blog/how-software-engineering-behavioral-interviews-are-evaluated-meta)
- Amazon scores against its Leadership Principles, asking what you did, how, and why — [Amazon](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii)

### Inferences

**Suggested scorecard per round (3-5 dimensions, each 1-4, with one evidence note)**

| Round | Dimensions |
|---|---|
| Algorithms | Communication; Problem solving; Code; Testing |
| AI closed-ended | Codebase understanding; Problem solving; AI judgement; Verification; Communication |
| AI open-ended | Scoping; Engineering decisions; Steering and reviewing AI; Code quality; Communication |
| Debugging | Method; Root cause; Fix and regression check; Communication |
| LLD | Requirements; Class responsibilities; Working code; Extensibility; Testing |
| System design | Requirements and priorities; High-level design; Depth and trade-offs; Communication and drive |
| Behavioural | Ownership; Ambiguity; Conflict and empathy; Growth; Scope (sets level) |
| Project deep dive | Personal contribution; Decisions and trade-offs; Impact; Reflection |

- Score each dimension with evidence before giving an overall verdict; that follows the OPM and re:Work practice.
- An even 4-point scale (no middle value) matches the Google, interviewing.io and Tech Interview Handbook descriptions.

### Gaps
- No complete official coding rubric from Meta, Google or Amazon was found.
- Sackett et al.'s work-sample figure could not be confirmed (table was an image). The structured-interview estimate covers all jobs, not software engineering.

## 4. What does the interviewer need in each phase of a 45-minute round, and how do hints work?

### Takeaway
An interviewer needs the current phase, time left, one or two signals to watch for, and the next suitable hint, not the full solution on screen. Good practice is to hint from general to specific after a few minutes of being stuck. No published standard for recording hints was found.

### Cited Findings
- Meter hints out from general to specific; not before the candidate has thought, not so late the interview overruns. Stuck for more than a few minutes usually means it is time to help — [Holloway](https://holloway.com/g/technical-recruiting-hiring/sections/hinting-and-helping-candidates-shine)
- Five hint kinds, roughly rising in strength: nudge the approach; general direction; general feedback ("something looks off"); specific feedback (a failing input); explain the flaw and ask for a fix, as a last attempt — [Holloway](https://holloway.com/g/technical-recruiting-hiring/sections/hinting-and-helping-candidates-shine)
- What matters after a hint is the reaction: quickly seeing and fixing the problem is good; confusion about why it matters is a concern — [Holloway](https://holloway.com/g/technical-recruiting-hiring/sections/hinting-and-helping-candidates-shine)
- "No major hints" is a basic positive signal for problem solving — [Tech Interview Handbook](https://www.techinterviewhandbook.org/coding-interview-rubrics/)
- [ANECDOTAL, SNIPPET] Interviewers say a light hint followed by recovery is rarely held against a candidate; large hints prevent assessment — [Blind](https://www.teamblind.com/post/interviewers-do-you-consider-it-a-negative-if-you-have-to-give-hints-xbbgxgx2)
- Published phase timings:
  - *System design:* requirements 5, entities 2, API 5, optional data flow 5, high-level design 10-15, deep dives 10 — [Hello Interview](https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery)
  - *LLD:* requirements 5, entities 3, class design 10-15, implementation 10, extensibility 5 — [Hello Interview](https://www.hellointerview.com/learn/low-level-design/in-a-hurry/delivery)
  - *Behavioural:* intro 5, past work 35 (5-6 questions), candidate questions 5 — [interviewing.io](https://interviewing.io/blog/how-software-engineering-behavioral-interviews-are-evaluated-meta)

### Inferences

**Algorithms, 45 min (synthesised; no single published source gives these minutes)**

| Phase | Min | Show the interviewer | Suitable hint |
|---|---|---|---|
| Intro and prompt | 0-3 | Prompt text, rules (AI allowed or not) | None |
| Clarify | 3-7 | 2-3 facts to reveal only if asked | "Any limits on the input you'd want to know?" |
| Approach | 7-15 | Expected approaches with complexity | Level 1 to 2 after about 3 min stuck |
| Code | 15-32 | Two or three common bugs | Level 3; stay silent if progressing |
| Test | 32-38 | Edge cases to expect | "How would you check this?" then level 4 |
| Follow-up | 38-42 | One harder variant | None |
| Candidate questions, close | 42-45 | Scorecard | n/a |

**Debugging, 45-60 min:** orient 5; reproduce and read the failure 5; hypothesis and localise 15-20; fix and full suite 10; next bug or regression test 10; summary 5.
- Hints: 1 "What does the trace tell you?" 2 "Which layer could produce that value?" 3 "Look at what calls this function." 4 name the function.

**Hint ladder to use across rounds**

| Level | Kind | Example | Suggested effect on score |
|---|---|---|---|
| 1 | Open question | "What's slow about this?" | None |
| 2 | Direction | "Could you avoid rescanning?" | None if used well |
| 3 | Specific pointer | "Try it with an empty list." | Note it; may cap that dimension at 3 |
| 4 | Explains the step | "A hash map gives constant lookup here." | Caps that dimension at 2 |

- The score effects are a proposal, loosely consistent with "no major hints" (Tech Interview Handbook) and "requiring guidance" at 2 of 4 (Aced/Exponent). They are not an industry rule.
- Record each hint as: time, level, dimension, and outcome (used at once / used with help / not used). One tap per hint keeps the load low.
- To avoid crowding the interviewer, show by default: phase and time left, "watch for" (at most 3 bullets), next hint. Keep collapsed: full solution, all follow-ups, full rubric. Open the scorecard at the end.
- The candidate must never receive the interviewer data. If it is kept in the shared room document, a candidate could read it.

### Gaps
- No company document found on how hints are logged or weighted.
- No study found on the best amount of on-screen interviewer guidance.

## 5. How should behavioural practice work?

### Takeaway
Build a bank of roughly 8-10 tagged stories, practise retelling them aloud, and spend most of the time on follow-up probes. Level is judged by the scope of the story, so the same rubric should be read against junior, mid or senior scope.

### Cited Findings
- [SNIPPET] A story bank of at least 8-10 situations across conflict, failure, influence, ownership and cross-functional work — [MentorCruise](https://mentorcruise.com/blog/behavioral-interview-for-software-engineers-the-prep-guide-that-actually-fits-yo/). Practitioner advice.
- [SNIPPET] A former Meta interviewer says ambiguity was the area he explored most in 500+ interviews — [The Behavioral](https://thebehavioral.substack.com/p/deeper-dive-into-the-signal-areas)
- Amazon recommends STAR (Situation, Task, Action, Result), specific examples, metrics, and showing risk, failure and growth — [Amazon](https://atoz.amazon/en-us/jobs/hiring-process/interview-prep/software-development-engineer-ii)
- Expect 5-6 questions in 45 min, each probed in depth — [interviewing.io](https://interviewing.io/blog/how-software-engineering-behavioral-interviews-are-evaluated-meta)
- Example probe: what was the strongest objection, and did the proposal change? — [Tech Interview Handbook](https://www.techinterviewhandbook.org/behavioral-interview-rubrics/)
- Google's sample follow-ups: primary goal and why; how teammates responded; what is next — [Google re:Work](https://rework.withgoogle.com/intl/en/guides/a-guide-to-structured-interviewing-for-better-hiring-practices)
- Level calibration (former Meta interviewer's scheme) — [interviewing.io](https://interviewing.io/blog/how-software-engineering-behavioral-interviews-are-evaluated-meta):

| Level | Scope | Conflict example |
|---|---|---|
| Junior (IC4 in this source) | Own area, mostly alone | Implementation disagreement with a coworker |
| Senior (IC5) | Whole team, 3+ people | Direction disagreement with coworkers or leads |
| Staff (IC6) | Whole org, 2+ teams | Disagreement across teams |

- Senior and staff candidates without the expected scope get a no-hire at that level even with good signals — [interviewing.io](https://interviewing.io/blog/how-software-engineering-behavioral-interviews-are-evaluated-meta)

### Inferences
- **Story card fields:** title; one-line headline; situation (2 sentences); what *I* did; result with a number; what I learned; signals covered; scope (people, teams, duration); last practised.
- **Coverage grid:** signals down, stories across; empty rows show what is missing.
- **STAR variants:** offer STAR as the default. "STAR plus Learning", or CARL (Context, Action, Result, Learning), suits failure and growth questions. No evidence was found that any variant performs better.
- **Probe ladder for the interviewer or AI:** (1) "What was your part specifically?" (2) "What else did you consider?" (3) "Who disagreed, and what did they say?" (4) "How did you know it worked?" (5) "What would you do differently?"
- **Weak signals to flag:** "we" throughout; no result; setup longer than the action; no trade-off; blaming others.
- **New-grad adjustment:** accept internships, course projects and clubs; judge clarity, ownership and learning over breadth of scope.
- **Add one AI story:** a time AI output was wrong and how it was caught.

### Gaps
- No validated comparison of STAR, CARL or other formats was found.
- Amazon's official per-principle scoring anchors are not public.

## 6. What evidence exists on what improves interview performance?

### Takeaway
Spaced retrieval and practice testing have strong general learning evidence (g about 0.5 to 0.7). Evidence specific to coding interviews is thin: one small randomised trial on being watched, and correlational vendor data on mock interviews. Coaching is linked to better structured-interview scores, but no pooled effect size was found.

### Cited Findings

| Technique | Evidence | Strength |
|---|---|---|
| Practice testing | Hedges g = 0.70 (Adesope 2017) and g = 0.50 (Rowland 2014), as cited in [a secondary paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC10409703) | Strong for learning in general; not tested on interviews |
| Practice testing, conditions | Beats restudy on retention and transfer; stronger when the delay is over a day; feedback adds only slightly — [Learning Scientists](https://www.learningscientists.org/blog/2017/2/9-1) | Strong |
| Spaced retrieval | [SNIPPET] g = 0.74 vs massed, 29 studies; expanding vs uniform schedules no real difference (g = 0.034) — [Latimier et al. 2021](https://link.springer.com/10.1007/s10648-020-09572-8) | Strong |
| Worked examples | [SNIPPET] g = 0.48 in mathematics; adding self-explanation prompts "may not be a fruitful design modification" — [Barbieri et al. 2023](https://link.springer.com/content/pdf/10.1007/s10648-023-09745-1.pdf) | Moderate; mathematics only |
| Being watched and thinking aloud | Randomised trial, 48 students: performance fell by more than half when watched. All women failed in public and passed in private, but numbers were very small — [NC State](https://news.ncsu.edu/2020/07/14/tech-job-interviews-anxiety/) | One small study; one problem; observation and talking aloud are not separated |
| Mock interviews (coding) | At least five practice interviews: "almost 2X as likely to pass" Facebook's process — [interviewing.io](https://interviewing.io/blog/technical-interview-practice-gap) | Weak: observational, no sample size given, vendor |
| Mock interviews (coding) | Predicted Google phone-screen pass 69% after 2 mocks, 76% after 3 — [interviewing.io](https://interviewing.io/blog/how-know-ready-interview-faang) | Weak: self-selected survey. The same study found **no** predictor of onsite-to-offer |
| Interview coaching | [SNIPPET] Coaching attendance positively related to situational interview scores, 213 police candidates, controlling for job knowledge and motivation; linked to better-organised answers — [Maurer, Solamon and colleagues, abstract listing](https://scite.ai/authors/jerry-m-solamon-GaW8Lx); full paper not opened | Moderate: field study, voluntary attendance |
| AI mock interviewer | 20 participants reported more confidence and better articulation; noted problems with conversational flow and timing — [arXiv 2506.16542](https://arxiv.org/abs/2506.16542v2) | Weak: self-report, no outcomes |

- Results vary between interviews: only about 20% of interviewees perform consistently from one to the next — [interviewing.io](https://interviewing.io/blog/technical-interview-practice-gap)

### Inferences
- **Spaced review:** resurface questions and stories on a simple uniform schedule. The evidence does not justify a complex expanding algorithm.
- **Attempt first, solution second:** withhold solutions until an attempt is made (retrieval). For an unfamiliar pattern, show a worked example first.
- **Practise under observation in steps:** solo untimed, solo timed and aloud, AI interviewer, then a friend. This is a reasonable response to the NC State result, not something it tested.
- **Do not judge readiness from one mock.** Show a trend over several sessions.
- **Do not promise a pass-rate gain.** "Five mocks doubles your odds" is vendor correlation.
- For a voice AI interviewer, turn-taking and timing are the known weak spot.

### Gaps
- No randomised trial of mock coding interviews with real hiring outcomes was found.
- No interview-specific pooled effect size for coaching or mock practice was found.
- Bisra et al. (2018) on self-explanation: effect size not verified.
