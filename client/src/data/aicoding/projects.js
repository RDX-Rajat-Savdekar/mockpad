// What everyone in the room may see about each AI coding project. Notes, reference
// solutions and changed requirements live beside each project and are only loaded
// for the interviewer (see loadProject.js).

export const ROUNDS = {
  closed: {
    label: 'Work in an existing project',
    minutes: 60,
    assistant: 'The assistant can explain and suggest. It cannot change files.',
  },
  open: {
    label: 'Build from a request',
    minutes: 75,
    assistant: 'The assistant can propose edits. A person accepts or rejects each one.',
  },
}

const OPEN_STEPS = [
  { name: 'Scope', minutes: 10, task: 'Read the request. Ask questions, state what you assume, and say what you are leaving out.' },
  { name: 'Plan', minutes: 5, task: 'Describe the data you will keep and the smallest first slice you can show working.' },
  { name: 'Build in slices', minutes: 45, task: 'Build one slice at a time. Read what the assistant proposes before you accept it, and run the tests after each change.' },
  { name: 'Review', minutes: 15, task: 'Show what works, what you did not check, and what it would still need before real people use it.' },
]

const orient = (task) => ({ name: 'Orient', minutes: 6, task })

export const PROJECTS = [
  {
    id: 'parcel-lockers',
    kind: 'closed',
    title: 'Parcel lockers',
    summary: 'A pickup wall puts parcels in the wrong lockers, has no way to send old ones back, and slows down when the wall is large.',
    open: 'lockers/bank.py',
    steps: [
      orient('Read the README and the code, then run the tests. Say in your own words what the program does and which tests fail.'),
      { name: 'Fix the bug', minutes: 14, tests: ['tests/test_bank.py'], task: 'The shop says large parcels are turned away while small lockers stand empty. Find the cause and fix it.' },
      { name: 'Add the feature', minutes: 24, tests: ['tests/test_returns.py'], task: 'Parcels nobody collects for more than 7 days should go back to the sender. Finish `return_unclaimed` in `lockers/bank.py`.' },
      { name: 'Make it scale', minutes: 16, tests: ['tests/test_scale.py'], task: 'A sorting centre wants a wall of 5,000 lockers. Find what gets slow and make it quick without changing the rules.' },
    ],
  },
  {
    id: 'tide-watch',
    kind: 'closed',
    title: 'Tide watch',
    summary: 'Harbor staff get wrong water levels for some stations, cannot see when a station went quiet, and wait too long for monthly reports.',
    open: 'tide/report.py',
    steps: [
      orient('Read the README and the code, then run the tests. Say in your own words how a line of text becomes an answer in the report.'),
      { name: 'Fix the bug', minutes: 14, tests: ['tests/test_report.py'], task: 'Staff at the pier say their highest level is wrong on days when the lighthouse station is also sending. Find the cause and fix it.' },
      { name: 'Add the feature', minutes: 24, tests: ['tests/test_gaps.py'], task: 'Stations sometimes stop sending. Finish `gaps` in `tide/report.py` so staff can see when and for how long.' },
      { name: 'Make it scale', minutes: 16, tests: ['tests/test_scale.py'], task: 'A month of readings takes too long. Make `rolling_high` quick for long windows.' },
    ],
  },
  {
    id: 'tool-library',
    kind: 'open',
    title: 'Tool library',
    summary: 'A community shed lends out tools and loses track of them. Turn a short, vague request into something volunteers can use.',
    open: 'README.md',
    steps: OPEN_STEPS,
  },
  {
    id: 'callback-desk',
    kind: 'open',
    title: 'Callback desk',
    summary: 'A help line wants to ring people back instead of keeping them on hold. Decide what the first version needs and build it.',
    open: 'README.md',
    steps: OPEN_STEPS,
  },
]

export const findProject = (id) => PROJECTS.find((project) => project.id === id)
