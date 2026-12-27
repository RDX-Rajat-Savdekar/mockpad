export default {
  steps: [
    ['Asks what counts as the same person, what to do when nobody answers, and how many agents there are.', 'Leaves out the phone system itself, opening hours and reports, and says so.'],
    ['Decides how a person moves between waiting, with an agent, waiting to be tried again, and closed.', 'Picks a first slice: ask, then next call.'],
    ['Checks that two agents never get the same person.', 'Notices that someone being called can ask again in the meantime.', 'Reveal the change once trying again works, about 40 minutes in.'],
    ['Names real gaps: nothing survives a restart, a crashed agent keeps a person forever, and phone numbers are private data.'],
  ],
  followUps: ['Which part of the change was hardest to fit in, and why?', 'What did you reject from the assistant, and why?', 'What would you watch on the first day?'],
  change: {
    title: 'Callers speak different languages',
    text: 'Marcus called: some callers need Spanish or French, and not every agent speaks them. `ask` should accept `language` ("en" if nothing is given). `next_call` should accept `languages`, the ones the agent speaks (only "en" if nothing is given), and only return people they can talk to. Add `stranded(languages)`: the people nobody on shift can talk to, longest wait first.',
  },
}
