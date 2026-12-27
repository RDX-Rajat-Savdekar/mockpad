export default {
  steps: [
    ['Runs the tests before changing anything.', 'Notices that three groups of tests fail for different reasons.'],
    [
      'Cause: `store` sorts lockers by the size name, so "large" comes before "medium" and "small". Sorting by the position in `SIZES` fixes it.',
      'Weak: special-casing small parcels in `store`, or changing the test.',
      'Ask: why did no error appear until the wall was busy?',
    ],
    [
      'Exactly 7 days is not late. Codes come back oldest first, not in wall order.',
      'A returned code must raise `AlreadyReturned`, so the bank has to remember it.',
      'Ask: what happens if the same code is stored again later?',
    ],
    [
      'Both `store` and `collect` look at every locker. A dictionary from code to locker fixes `collect`; a heap of free lockers per size fixes `store`.',
      'A plain list of free lockers breaks the "first in the wall" rule once parcels leave out of order.',
      'Ask: which of the two changes helped more, and how do you know?',
    ],
  ],
  followUps: ['What did you reject from the assistant, and why?', 'What would you test next?', 'What breaks if two couriers store at the same moment?'],
}
