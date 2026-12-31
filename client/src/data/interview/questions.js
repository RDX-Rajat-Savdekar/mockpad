// Questions for the AI interview, in MockPad's own words.
export const INTERVIEW_ROUNDS = [
  {
    id: 'coding',
    label: 'Coding',
    about: 'Talk through a problem and write Python beside it',
    pad: 'Your code',
    questions: [
      { title: 'Most common words', starter: 'def top_words(words, k):\n    ', text: 'You get a list of words and a number k. Return the k most common words. When two words are equally common, the one that comes first in the alphabet goes first.' },
      { title: 'Merge busy times', starter: 'def merge(meetings):\n    ', text: 'You get a list of meetings, each with a start and an end time. Join the ones that overlap and return the busy times in order. Meetings that only touch count as one.' },
      { title: 'Longest run without repeats', starter: 'def longest_unique(text):\n    ', text: 'You get a string. Return the length of its longest unbroken part in which no character appears twice.' },
      { title: 'Count the islands', starter: 'def count_islands(grid):\n    ', text: 'You get a grid of land and water squares. Land squares that touch up, down, left or right belong to one island. Return how many islands there are.' },
      { title: 'Cache with a limit', starter: 'class Cache:\n    def __init__(self, capacity):\n        ', text: 'Design a cache that holds a fixed number of items. When it is full and a new item comes in, the item that was not used for the longest time is thrown out. Reading and writing should both be fast.' },
      { title: 'Course order', starter: 'def order(count, needs):\n    ', text: 'You get a number of courses and pairs saying which course must be taken before another. Return an order in which all of them can be taken, or an empty list when there is none.' },
      { title: 'Search in a turned list', starter: 'def find(nums, target):\n    ', text: 'A sorted list of different numbers was cut at some point and its two parts were swapped. Find the position of a target number, or return -1, without looking at every number.' },
      { title: 'Limit requests', starter: 'class RateLimiter:\n    def allow(self, user, now):\n        ', text: 'Write a class that decides whether a user’s request is allowed. Each user may make at most five requests in any ten seconds. Then talk about what changes when several servers share the work.' },
    ],
  },
  {
    id: 'design',
    label: 'System design',
    about: 'Draw a design while you explain it',
    pad: '',
    notes: 'Requirements:\n- \n\nNumbers:\n- ',
    questions: [
      { title: 'Short links', text: 'Design a service that turns long links into short ones and sends people who open a short link to the original page.' },
      { title: 'Group chat', text: 'Design a chat app for groups of up to a few hundred people. Messages arrive within a second, and people who were offline get what they missed.' },
      { title: 'News feed', text: 'Design the home feed of a social app, where people see new posts from those they follow. A few accounts have millions of followers.' },
      { title: 'Ticket sales', text: 'Design a site that sells seats for concerts. The same seat must never be sold twice, and a popular concert brings a huge crowd in its first minute.' },
      { title: 'File sync', text: 'Design a service that keeps a folder the same on all of a person’s devices, also when two devices change the same file.' },
      { title: 'Notifications', text: 'Design a system that sends notifications by phone, email and text message for many products in one company, without sending any of them twice.' },
    ],
  },
  {
    id: 'behavioral',
    label: 'Behavioral',
    about: 'Tell a story and answer follow-up questions',
    pad: 'Your story notes',
    questions: [
      ['A disagreement', 'Tell me about a time you disagreed with someone on your team about a technical decision.'],
      ['A failure', 'Tell me about something you worked on that did not go well. What did you do about it?'],
      ['A tight deadline', 'Tell me about a time you had to deliver something with far less time than you wanted.'],
      ['Work you are proud of', 'Tell me about the project you are most proud of, and your own part in it.'],
      ['Hard feedback', 'Tell me about a time you were given feedback that was hard to hear.'],
      ['Taking the lead', 'Tell me about a time you took charge of something nobody had asked you to do.'],
      ['Not enough information', 'Tell me about a decision you had to make without having all the facts.'],
      ['Helping someone', 'Tell me about a time you helped a colleague who was stuck or struggling.'],
    ].map(([title, text]) => ({ title, text, starter: 'Situation:\nWhat I did:\nResult:\n' })),
  },
]

export const findInterviewRound = (id) => INTERVIEW_ROUNDS.find((round) => round.id === id)

export const anyQuestion = ({ questions }) => questions[Math.floor(Math.random() * questions.length)]
