// One anonymous record for each time a room was used: how long, how many people, and how far
// they got. Room IDs, names, code and notes stay out of it; the document is only asked
// whether something is there.
const GAP_MS = 10 * 60 * 1000 // a reload, or everybody back soon, is the same session

// The browser writes the round, so only names known here are kept.
const ROUNDS = new Set(['algorithms', 'debugging', 'low-level-design', 'system-design', 'behavioral', 'ai-closed', 'ai-open', 'leetcode', 'general'])

const STEPS = {
  question: (shared) => shared.has('questionId'),
  code: (_shared, doc) => doc.getText('monaco').length > 0,
  ran: (shared, doc) => shared.has('output') || doc.getMap('aiRound').has('tests'),
  board: (_shared, doc) => [...doc.getMap('whiteboardElements').values()].some((element) => !element?.isDeleted),
  scored: (shared) => [...shared.keys()].some((key) => key.startsWith('scorecard-')),
}

function createRoomSessions({ record, gapMs = GAP_MS }) {
  const open = new Map() // room name -> session

  function look(session, doc) {
    if (!doc) return
    const shared = doc.getMap('shared')
    const round = shared.get('demoSeeded') ? 'demo' : shared.get('round') ?? shared.get('interviewType')
    session.round = round === 'demo' || ROUNDS.has(round) ? round : ''
    for (const [step, reached] of Object.entries(STEPS)) if (reached(shared, doc)) session.steps.add(step)
  }

  function pause(session, now = Date.now()) {
    if (session.since) session.ms += now - session.since
    session.since = 0
  }

  function finish(name, doc) {
    const session = open.get(name)
    if (!session) return
    open.delete(name)
    clearTimeout(session.timer)
    pause(session)
    look(session, doc)
    if (session.people > 1) session.steps.add('together')
    record({ kind: 'room', at: session.at, round: session.round, ms: session.ms, people: session.people, steps: [...session.steps] })
  }

  return {
    join(name, people) {
      let session = open.get(name)
      if (!session) open.set(name, session = { at: Date.now(), since: 0, ms: 0, people: 0, round: '', steps: new Set() })
      clearTimeout(session.timer)
      session.since ||= Date.now()
      session.people = Math.max(session.people, people)
    },
    // Everybody left. The document is about to go from memory, so it is looked at now.
    empty(name, doc) {
      const session = open.get(name)
      if (!session) return
      pause(session)
      look(session, doc)
      session.timer = setTimeout(() => finish(name), gapMs).unref()
    },
    finish,
    finishAll(docs) { for (const name of [...open.keys()]) finish(name, docs.get(name)) },
  }
}

module.exports = { createRoomSessions }
