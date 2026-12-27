export default {
  steps: [
    ['Follows a line from `load` to the report.', 'Sees that the failing test is in the report but does not assume the bug is there.'],
    [
      'Cause: `load` keeps one reading per time, so two stations that send at the same time replace each other. The key needs the station too.',
      'Weak: changing `highest`, which only hides the lost readings.',
      'Ask: which other answers were wrong because of this?',
    ],
    [
      'Only this station counts. A reading a few minutes late is not a gap, so the count has to be rounded.',
      'The README does not say how late is too late. A strong candidate asks or states an assumption.',
      'Ask: what should happen for the time after the last reading?',
    ],
    [
      'The loop looks at every reading for each reading. Keeping only levels that can still be the highest gives one pass (a queue whose levels fall from left to right).',
      'Slicing to the window helps but still slows down as the window grows.',
      'Ask: why is it safe to throw a lower, older level away?',
    ],
  ],
  followUps: ['What did you reject from the assistant, and why?', 'How would you handle readings that arrive out of order, live?', 'What would you log in production?'],
}
