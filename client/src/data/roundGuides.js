// What each round is for and how to go about it, in MockPad's own words. One source for the
// guide, the tips in a room and the cues during an AI interview.
//
// `steps` are [name, cue, the minute most people are done]. The minutes are MockPad's own rule of
// thumb for a round of `minutes`. The AI interviewer knows the same steps, in the same order:
// see KINDS in server/interview/prompts.js.
const NO_AI = 'Most companies do not allow AI here unless they tell you. Ask if you are not sure.'

export const ROUND_GUIDES = {
  algorithms: {
    label: 'Coding',
    minutes: 45,
    purpose: 'Turn an unclear problem into correct code while somebody follows your thinking.',
    judged: ['Solving the problem', 'Working, readable code', 'Testing it yourself', 'Explaining your choices'],
    steps: [
      ['Clarify', 'Restate the problem. Ask about input size and odd cases, then work one small example.', 8],
      ['Agree a plan', 'Say the simple way and its cost in a sentence. Then say the better way, and agree on it before you type.', 17],
      ['Code', 'Write the main path first. Say what each part is for, not every line.', 32],
      ['Test', 'Walk through a small example without being asked. Then try empty, single and repeated values.', 38],
      ['Cost and follow-up', 'Give time and space. Then say what you would change for much bigger input.', 41],
    ],
    strong: '“Checking every pair works but repeats the lookup. A map makes that one step, so it is O of n time and space. Shall I write that?”',
    weak: '“I think I can use a map here.” Then five silent minutes of typing.',
    avoid: ['Typing before you have a plan', 'Holding on to one clever idea that does not work yet', 'Saying you are done without a test', 'Letting a hint pass without using it'],
    say: [
      ['Starting', 'Let me restate it. Can the input be empty or have duplicates?'],
      ['Needing quiet', 'Give me a moment to think this through.'],
      ['Stuck', 'I have a slow version. I am choosing between sorting and a map. Is one closer to what you want?'],
      ['After a hint', 'So the order matters here. That means I can drop the second loop.'],
    ],
    levels: ['Correct with a light hint at most, and you can explain the cost.', 'You lead, test unasked and compare two ways.', 'You handle a vague question and a changed rule, and find your own bugs.'],
    ai: NO_AI,
  },

  aiCoding: {
    label: 'AI coding',
    minutes: 60,
    purpose: 'Show engineering judgement when an assistant can write the code.',
    judged: ['Understanding code you did not write', 'Deciding what the AI does and what you do', 'Checking its work', 'Explaining every line you keep'],
    steps: [
      ['Get your bearings', 'Read the brief, the main files and the tests. Run it once before you ask the AI anything.', 12],
      ['Say your plan', 'Say how you think it works and what you will do first. Then hand over one small piece.', 20],
      ['Build in small pieces', 'Ask for one thing, read it, run it, then keep it or reject it. Say why.', 40],
      ['Improve', 'Look for what breaks or slows down with much bigger input.', 54],
      ['Wrap up', 'Run everything again. Say what you checked and what you did not.', 60],
    ],
    strong: '“This passes the test but changes what the function returns, so I will not use it. I will ask only for the sorting part.”',
    weak: 'Pasting in the whole task, accepting a large answer, and asking again when it fails.',
    avoid: ['Asking the AI before you have read the code', 'Several changes without a run between them', 'Going silent while you write prompts', 'Keeping code you could not explain'],
    say: [
      ['Before the first prompt', 'Let me say how I think this works before I use the assistant.'],
      ['Handing over', 'I will ask only for this helper. I am keeping the search logic.'],
      ['Checking', 'The tests pass, but none covers empty input. I will add one.'],
    ],
    levels: ['You understand the code, fix the bug and can explain each line.', 'You choose the approach, add tests and reach the improvements.', 'You find problems beyond the task and cover failures and production.'],
    ai: 'Ask what the AI may do: only chat, or also change files? The rules differ from company to company.',
  },

  debugging: {
    label: 'Debugging',
    minutes: 50,
    purpose: 'Find out why code you did not write fails, and fix the cause.',
    judged: ['Finding your way around', 'One clear theory at a time', 'Fixing the cause, not the symptom', 'Checking that nothing else broke'],
    steps: [
      ['Understand and reproduce', 'Read the failing case first. Say what should happen and what happens instead.', 12],
      ['State a theory', 'Name one cause, and the check that would prove you wrong.', 20],
      ['Fix', 'Make the smallest change, in the place that owns the mistake.', 35],
      ['Check', 'Run the failing case, then everything else. Try one case right beside it.', 44],
      ['Explain', 'Say the cause, the fix, and how a test would have caught it.', 50],
    ],
    strong: '“I think the total is kept from the last call. If I am right, the second run gives double.”',
    weak: 'Changing three lines at once to see whether the test goes green.',
    avoid: ['Editing before you have a theory', 'Ignoring what the wrong output tells you', 'Looking only in the file where it shows', 'Stopping after one green test'],
    say: [
      ['Starting', 'I will read the tests first, so I know what correct means.'],
      ['Theory was wrong', 'That rules out the cache. Next I will look at the input.'],
      ['Fixed', 'That was the cause. Now I will check that I have not broken the other path.'],
    ],
    levels: ['You find and explain the fault in the code you are given.', 'You also add a test and check side effects unasked.', 'You also cover rolling back, monitoring and how it got in.'],
    ai: NO_AI,
  },

  systemDesign: {
    label: 'System design',
    minutes: 45,
    purpose: 'Turn a vague need into a design you can defend.',
    judged: ['Finding the real requirements', 'A complete design that works', 'Choices with reasons and costs', 'Knowing what fails first'],
    steps: [
      ['Requirements', 'Agree two or three features, what matters most, and what you leave out. Ask whether numbers matter here.', 9],
      ['Data and API', 'Name the main things you store, and one call for each feature.', 14],
      ['Simple design', 'Draw the fewest boxes that serve every feature. Follow one request all the way through.', 27],
      ['Go deep', 'Take the hardest part. Compare two ways, choose one, and say what it costs.', 40],
      ['Wrap up', 'Go back to the requirements. Say what is covered, what is weak and what comes next.', 45],
    ],
    strong: '“Reads are far more common, so I will cache them. That means a change can show up a few seconds late, which is fine for this page.”',
    weak: '“We could use this database, or that one, or maybe a queue.” And no decision.',
    avoid: ['Drawing before you agree on the features', 'Collecting requirements and never using them again', 'Naming tools you cannot explain', 'Going deep before the whole design works'],
    say: [
      ['Scope', 'Users must be able to do these three things. Is that the right focus?'],
      ['Numbers', 'I will work out the size when it changes a choice, or now if you prefer.'],
      ['New to you', 'I have not worked on that directly, but I can reason about it.'],
    ],
    levels: ['One complete, simple design, explained plainly.', 'You lead the first half, with a clear API and a design that works.', 'You lead nearly all of it, find the weak spots and go deep on failures.'],
    ai: NO_AI,
  },

  lowLevelDesign: {
    label: 'Low-level design',
    minutes: 45,
    purpose: 'Divide the work inside one program, so that the next rule is easy to add.',
    judged: ['Asking for the rules first', 'Classes with one clear job', 'Simple code that works', 'A new rule without a rewrite'],
    steps: [
      ['Rules and limits', 'Ask what it must do, what can go wrong, and what is left out. Ask whether the code has to run.', 5],
      ['Classes', 'Name the main classes and who owns each rule. Keep the part most likely to change separate.', 15],
      ['Code one path', 'Write one main action from start to finish before you add more.', 33],
      ['Trace it', 'Walk one real example through your code.', 36],
      ['A new rule', 'Say where it fits before you write it. Change what you have instead of starting again.', 42],
    ],
    strong: '“Prices are most likely to change, so I will keep them out of the order class.”',
    weak: 'One class that does everything, or five patterns where two plain classes would do.',
    avoid: ['Coding before you agree on the classes', 'Many tiny classes', 'Forcing in a pattern', 'Starting again when a rule changes'],
    say: [
      ['Starting', 'The part most likely to change is pricing, so I will keep that separate.'],
      ['Saving time', 'I will leave this part empty and come back if you want it.'],
      ['A new rule', 'That fits here as a new class. This one line changes too.'],
    ],
    levels: ['Clear classes and one path that works.', 'One or two new rules fit in easily.', 'Several new rules fit, and you cover two people using it at once.'],
    ai: NO_AI,
  },

  behavioral: {
    label: 'Behavioral',
    minutes: 45,
    purpose: 'Show how you really work, with true stories. The size of the story often sets your level.',
    judged: ['One real event', 'Your own part in it', 'Why it was hard', 'A result, and what changed after it'],
    steps: [
      ['The situation', 'Two or three sentences: what was going on, and what was at stake.'],
      ['What you did', 'Spend most of your answer here. Say “I”, and say what you decided against.'],
      ['The result', 'Say what came of it and how you know. A rough number is fine if you say that it is rough.'],
      ['The lesson', 'One thing you do differently now, and when you last did it. Then stop and let them ask.'],
    ],
    strong: '“I stopped the release, because a refund could be paid twice. I wrote the check myself and asked Sam to try to break it.”',
    weak: '“We usually communicate well, so we worked it out as a team.”',
    avoid: ['A habit instead of one event', '“We” from start to end', 'A long setup', 'A number you could not defend'],
    say: [
      ['Your part', 'My part was the data model. A teammate built the page.'],
      ['No exact number', 'I do not remember the exact figure. It was roughly this, and this is how I measured it.'],
      ['A failure', 'What I missed was this. Since then I do this instead.'],
      ['Finishing', 'Is that enough detail, or shall I go deeper on one part?'],
    ],
    levels: ['A task on your own team, a course project or an internship.', 'A change you carried through mostly alone.', 'A change for a whole team or several, with people who disagreed.'],
    ai: 'Use AI to practise, never to make up a story. Keep one sheet of facts for each story, so the details always match.',
  },
}

export const LEVELS = ['New grad', 'Mid', 'Senior']

// Six habits that help in every round, for rooms without a round of their own.
export const HABITS = [
  'Ask before you build. Questions are left vague on purpose.',
  'Say your plan and what it costs, and agree on it.',
  'Get something small working, then improve it.',
  'Test it without being asked.',
  'Be able to explain every decision, also when AI helped.',
  'Tell true, specific stories, and say “I”.',
]

// By the guide id of a room's round or of a question. Talks without a fixed shape have none.
export const roundGuide = (id) => ROUND_GUIDES[['aiAssisted', 'openBuild'].includes(id) ? 'aiCoding' : id] ?? null
