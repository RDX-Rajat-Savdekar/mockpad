// When has somebody finished? Muse tells of every small pause, and a reply is made at once but
// kept silent. These are the milliseconds of quiet it is kept for, judged by the words.

const NOTICE_MS = 200 // the shortest pause Muse can tell of
const NOTICED_MS = 350 // how long it has been quiet by the time it does
const LONG_ANSWER_MS = 4000 // people stop to think in a long answer

const QUIET = { // short, normal and long waiting, as set on the page
  400: { over: 400, done: 900, long: 1300, open: 1800 },
  600: { over: 400, done: 1350, long: 1750, open: 2400 },
  1000: { over: 700, done: 1900, long: 2500, open: 3500 },
}

// A question alone does not count: people ask one and go on.
const OVER = /\b(that'?s (it|all|my answer|what i('d| would) do)|i'?m done|what do you think|does that make sense|your turn)[.!?]?$/
const OPEN = /(,|\.\.\.|…|-)$|\b(and|or|but|so|because|then|if|when|with|to|the|a|an|of|for|in|on|is|are|like|um+|uh+|er+m?|hmm+|well|let me (think|see)|i (think|mean|guess)|you know)[.,]?$/

// `text` is the answer so far, or null when its last words are not known yet.
function holdMs(text, talkedMs, patience) {
  const quiet = QUIET[patience] ?? QUIET[600]
  const said = text?.toLowerCase().replaceAll('’', "'").trim()
  const need = !said || OPEN.test(said) ? quiet.open : OVER.test(said) ? quiet.over : talkedMs > LONG_ANSWER_MS ? quiet.long : quiet.done
  return Math.max(0, need - NOTICED_MS)
}

module.exports = { NOTICE_MS, holdMs }
