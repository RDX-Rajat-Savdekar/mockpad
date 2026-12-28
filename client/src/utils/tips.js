import { RESOURCES } from '../data/resources'

// The most useful quick tips for an interview type.
export function getTips(interviewType) {
  switch (interviewType) {
    case 'leetcode':
      return {
        heading: 'Before you start coding',
        items: RESOURCES.leetcode.tips.slice(0, 5),
      }
    case 'behavioral':
      return {
        heading: 'Behavioral interview tips',
        items: [
          'Use the STAR format: Situation → Task → Action → Result.',
          'Speak in "I" not "we" — the interviewer wants to know what YOU did.',
          'Quantify your results whenever possible.',
          'Prepare 6–8 strong stories that can flex across different questions.',
          'It\'s fine to take 10–15 seconds to think before answering.',
        ],
      }
    case 'system-design':
      return {
        heading: 'System design tips',
        items: [
          'Clarify requirements first — functional AND non-functional.',
          'State your assumptions explicitly before diving in.',
          'Draw as you talk — use the whiteboard from the start.',
          'Estimate scale early: DAU, QPS, storage. Numbers anchor your design.',
          'Discuss trade-offs for every major decision you make.',
        ],
      }
    default:
      return {
        heading: 'Interview tips',
        items: RESOURCES.general.tips.slice(0, 5).map(t => `${t.title}: ${t.body}`),
      }
  }
}
