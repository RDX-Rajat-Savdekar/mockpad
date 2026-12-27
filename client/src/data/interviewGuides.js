// General interviewer guidance per kind of round. It never refers to a specific
// question: question notes come from QBank, or are missing and shown as missing.
// Phase `end` is in minutes, for a round of the length of the last phase.

export const QUESTION_TYPES = {
  dsa: { label: 'Algorithms', roomType: 'leetcode', guide: 'algorithms' },
  debug: { label: 'Debugging', roomType: 'leetcode', guide: 'debugging' },
  lld: { label: 'Low-level design', roomType: 'system-design', guide: 'lowLevelDesign' },
  hld: { label: 'System design', roomType: 'system-design', guide: 'systemDesign' },
  behavioral: { label: 'Behavioral', roomType: 'behavioral', guide: 'behavioral' },
  genai: { label: 'GenAI', roomType: 'general', guide: 'discussion' },
  'ai-assisted': { label: 'AI-assisted coding', roomType: 'general', guide: 'aiAssisted' },
  takehome: { label: 'Take-home', roomType: 'general', guide: 'openBuild' },
  'oa-sim': { label: 'Online assessment', roomType: 'general', guide: 'discussion' },
  puzzle: { label: 'Puzzle', roomType: 'general', guide: 'discussion' },
}

export const ROOM_TYPE_GUIDES = {
  leetcode: 'algorithms',
  'system-design': 'systemDesign',
  behavioral: 'behavioral',
  general: 'discussion',
}

export const GUIDES = {
  algorithms: {
    label: 'Algorithms',
    phases: [
      { name: 'Intro and prompt', end: 3, watch: ['Restates the problem in their own words'], hints: [] },
      {
        name: 'Clarify',
        end: 7,
        watch: ['Asks about input size and limits', 'Raises edge cases early', 'Works through an example'],
        hints: ['Any limits on the input you’d want to know?'],
      },
      {
        name: 'Approach',
        end: 15,
        watch: ['Compares at least two approaches', 'States time and space cost', 'Agrees on a plan before coding'],
        hints: ['What’s slow about this?', 'Is any work being repeated that you could avoid?', 'Try your idea on a tiny example, step by step.'],
      },
      {
        name: 'Code',
        end: 32,
        watch: ['Explains while writing', 'Clear names and small steps', 'Notices their own mistakes'],
        hints: ['Talk me through what this part does.', 'Something looks off in this section. Can you find it?', 'Try it with an empty input.'],
      },
      {
        name: 'Test',
        end: 38,
        watch: ['Dry-runs a normal case', 'Picks edge cases without being asked', 'Fixes the cause, not the symptom'],
        hints: ['How would you check this?', 'Which input is most likely to break it?', 'Trace the smallest possible input line by line.'],
      },
      { name: 'Follow-up', end: 42, watch: ['Adapts the solution instead of starting over', 'Explains what changes in the cost'], hints: [] },
      { name: 'Close', end: 45, watch: ['Leave time for their questions', 'Write your notes while they are fresh'], hints: [] },
    ],
  },
  debugging: {
    label: 'Debugging',
    phases: [
      { name: 'Orient', end: 5, watch: ['Reads the code before editing', 'Says what the system should do'], hints: ['What is this code meant to do?'] },
      {
        name: 'Reproduce',
        end: 10,
        watch: ['Reads the whole failure message', 'Finds a reliable way to trigger it'],
        hints: ['What does the trace tell you?'],
      },
      {
        name: 'Find the cause',
        end: 28,
        watch: ['Forms a theory, then tests it', 'Narrows the search step by step', 'Changes one thing at a time'],
        hints: ['What does the trace tell you?', 'Which layer could produce that value?', 'Look at what calls this function.'],
      },
      { name: 'Fix', end: 38, watch: ['Fixes the cause, not the symptom', 'Keeps the change small', 'Reruns every test'], hints: ['What else could this change affect?'] },
      { name: 'Next bug or regression test', end: 45, watch: ['Adds a test that would have caught it'], hints: ['How would you stop this coming back?'] },
      { name: 'Summary', end: 50, watch: ['Explains cause and fix clearly', 'Is honest about what is not checked'], hints: [] },
    ],
  },
  lowLevelDesign: {
    label: 'Low-level design',
    phases: [
      { name: 'Requirements', end: 5, watch: ['Asks what is in and out of scope', 'Writes the rules down'], hints: ['Which actions must it support first?'] },
      { name: 'Entities', end: 8, watch: ['Finds the main objects', 'Knows how they relate'], hints: ['Which nouns in the prompt need their own state?'] },
      {
        name: 'Class design',
        end: 22,
        watch: ['Gives each class one clear job', 'Keeps state where it is used', 'Explains trade-offs'],
        hints: ['Who should own this piece of data?', 'What does this class need to know about the others?', 'Walk one request through your classes.'],
      },
      {
        name: 'Implementation',
        end: 32,
        watch: ['Turns the design into working code', 'Handles invalid input and state'],
        hints: ['Which method matters most? Start there.', 'What happens if this is called twice?'],
      },
      { name: 'Extend', end: 40, watch: ['Adds a rule without rewriting', 'Says how they would test it'], hints: ['Which parts would change if we added a new kind?'] },
      { name: 'Close', end: 45, watch: ['Leave time for their questions', 'Write your notes while they are fresh'], hints: [] },
    ],
  },
  systemDesign: {
    label: 'System design',
    phases: [
      {
        name: 'Requirements',
        end: 5,
        watch: ['Separates features from qualities such as speed', 'Picks the few that matter most', 'Asks about scale'],
        hints: ['Who uses this, and how many of them?'],
      },
      { name: 'Entities and API', end: 12, watch: ['Names the core data', 'Defines an API that covers the features'], hints: ['What would the client need to send and get back?'] },
      {
        name: 'High-level design',
        end: 27,
        watch: ['Meets every main feature, simply first', 'Traces one request end to end', 'Justifies each component'],
        hints: ['Walk me through one request.', 'Where is this data stored, and who writes it?', 'What happens if this part is slow or down?'],
      },
      {
        name: 'Deep dives',
        end: 40,
        watch: ['Finds the weak points unprompted', 'Weighs options with reasons', 'Uses numbers to decide'],
        hints: ['Which part fails first as traffic grows?', 'What are you giving up with that choice?', 'What would happen at 100 times the load?'],
      },
      { name: 'Close', end: 45, watch: ['Sums up trade-offs and next steps', 'Leave time for their questions'], hints: [] },
    ],
  },
  behavioral: {
    label: 'Behavioral',
    hintLabel: 'Probe',
    phases: [
      { name: 'Intro', end: 5, watch: ['Put them at ease', 'Explain that you will ask follow-ups'], hints: [] },
      {
        name: 'Stories and probes',
        end: 40,
        watch: ['Says what they did, not only “we”', 'Gives a result, ideally with a number', 'Reflects on what they learned'],
        hints: [
          'What was your part specifically?',
          'What else did you consider?',
          'Who disagreed, and what did they say?',
          'How did you know it worked?',
          'What would you do differently?',
        ],
      },
      { name: 'Their questions', end: 45, watch: ['Leave time for their questions', 'Write your notes while they are fresh'], hints: [] },
    ],
  },
  aiAssisted: {
    label: 'AI-assisted coding',
    phases: [
      { name: 'Orient', end: 6, watch: ['Reads before editing or prompting', 'Runs the tests first'], hints: ['What does this system do today?'] },
      {
        name: 'Fix or first task',
        end: 18,
        watch: ['Finds the cause, not the symptom', 'Can work without the AI', 'Keeps the change small'],
        hints: ['What is your theory?', 'What does the failing test expect?'],
      },
      {
        name: 'Build the feature',
        end: 40,
        watch: ['States an approach before prompting', 'Checks each AI suggestion', 'Can explain any line'],
        hints: ['Walk me through this block.', 'What did you reject, and why?', 'How do you know this part is correct?'],
      },
      { name: 'Scale it', end: 54, watch: ['Links data size to the choice of algorithm', 'Measures before changing'], hints: ['What would break at 100 times the input?'] },
      { name: 'Wrap up', end: 60, watch: ['Is honest about what was not checked', 'Names risks and next steps'], hints: [] },
    ],
  },
  openBuild: {
    label: 'Open-ended build',
    phases: [
      { name: 'Scope', end: 10, watch: ['Finds gaps in the brief', 'States assumptions', 'Says what is cut'], hints: ['What is the smallest useful version?'] },
      { name: 'Plan', end: 15, watch: ['Picks a first slice they can show'], hints: ['What could you demo first?'] },
      {
        name: 'Build in slices',
        end: 50,
        watch: ['Makes small changes and runs them', 'Reviews AI output before keeping it', 'Keeps to the scope'],
        hints: ['What are you checking next?', 'Walk me through this block.', 'What did you reject, and why?'],
      },
      { name: 'Change request', end: 60, watch: ['The design absorbs the change', 'Asks what matters most'], hints: ['Which parts does this touch?'] },
      { name: 'Review', end: 75, watch: ['Explains trade-offs', 'Knows what production would still need'], hints: [] },
    ],
  },
  discussion: {
    label: 'Technical question',
    phases: [
      { name: 'Clarify', end: 3, watch: ['Restates the question', 'Asks for missing context'], hints: ['What would you want to know first?'] },
      {
        name: 'Answer',
        end: 10,
        watch: ['Leads with a clear answer', 'Explains why, not only what', 'Gives a concrete example'],
        hints: ['Can you give an example?', 'What makes you choose that?'],
      },
      {
        name: 'Go deeper',
        end: 17,
        watch: ['Compares alternatives', 'Knows the limits of their answer', 'Says so when unsure'],
        hints: ['What are you giving up with that choice?', 'When would that not work?', 'How would you check it?'],
      },
      { name: 'Close', end: 20, watch: ['Leave time for their questions', 'Write your notes while they are fresh'], hints: [] },
    ],
  },
}
