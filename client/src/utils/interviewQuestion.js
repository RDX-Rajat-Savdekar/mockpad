import { findInterviewRound } from '../data/interview/questions.js'
import { QUESTION_TYPES } from '../data/interviewGuides.js'
import { roundGuide } from '../data/roundGuides.js'

// Which round a kind of QBank question is asked in. Take-homes and AI-assisted projects
// need more than a talk, so they are left out.
export const ROUND_OF_TYPE = {
  dsa: 'coding', debug: 'coding', 'oa-sim': 'coding', puzzle: 'coding',
  hld: 'design', lld: 'design', genai: 'design',
  behavioral: 'behavioral',
}
// Debugging and low-level design have steps of their own inside a round.
const KIND_OF_ROUND = { coding: 'algorithms', design: 'systemDesign', behavioral: 'behavioral' }
export const kindOf = (round, question) => question?.kind ?? KIND_OF_ROUND[round.id]

export const SPOKEN_TYPES = Object.keys(ROUND_OF_TYPE)
export const firstTypeOf = (roundId) => SPOKEN_TYPES.find((type) => ROUND_OF_TYPE[type] === roundId)

export const MAX_QUESTION = 8000 // the server cuts there too
const MAX_GUIDE = 5000

function questionText({ prompt, examples, constraints }) {
  return [
    prompt,
    ...examples.map(({ input, output, explanation }, i) => [`Example ${i + 1}`, `Input: ${input}`, `Output: ${output}`, explanation].filter(Boolean).join('\n')),
    constraints && `Constraints\n${constraints}`,
  ].filter(Boolean).join('\n\n').slice(0, MAX_QUESTION)
}

// QBank's answer notes, which only the AI gets to read during the interview.
function guideText(guide, followUps) {
  return [
    guide?.approach && `Approach: ${guide.approach}`,
    guide?.complexity && `Cost: ${Object.entries(guide.complexity).map(([name, cost]) => `${name} ${cost}`).join(', ')}`,
    guide?.pitfalls?.length && `Common mistakes: ${guide.pitfalls.join('; ')}`,
    followUps?.length && `Follow-up questions to choose from: ${followUps.join(' | ')}`,
  ].filter(Boolean).join('\n').slice(0, MAX_GUIDE)
}

export function fromQBank(found, guide = null, followUps = null) {
  const round = findInterviewRound(ROUND_OF_TYPE[found.type])
  const coding = round.id === 'coding'
  const kind = QUESTION_TYPES[found.type].guide
  return {
    round,
    question: {
      id: found.id,
      kind: roundGuide(kind) ? kind : kindOf(round),
      title: found.title,
      text: questionText(found),
      guide: guideText(guide, followUps),
      starter: coding ? found.starter ?? '' : round.questions[0].starter ?? '',
      language: (coding && found.starterLanguage) || 'python',
    },
  }
}
