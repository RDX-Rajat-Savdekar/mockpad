export default {
  steps: [
    ['Asks who uses it, how tools are told apart, how long a loan is, and what happens when something is late.', 'Leaves out logins, payments and photos on purpose, and says so.'],
    ['Keeps one record per physical tool, not per kind of tool.', 'Picks a first slice that answers "who has it?"'],
    ['Reads each proposed edit and can explain it.', 'Watch for features nobody asked for.', 'Reveal the change once lending and returning work, about 40 minutes in.'],
    ['Names real gaps: nothing is saved to disk, members are only names, and there is no history of past loans.'],
  ],
  followUps: ['Which part of the change was hardest to fit in, and why?', 'What did you reject from the assistant, and why?', 'How would two volunteers use this at once?'],
  change: {
    title: 'People want to wait for a tool that is out',
    text: 'Priya called: people keep asking to be next for the drill. Add `wait_for(tool_id, member)`. When a tool comes back, it is kept for the first person in line for 2 days. If they do not come, it is kept for the next person for 2 days, and so on. When the line is empty, anyone can borrow it. Asking twice does not give two turns.',
  },
}
