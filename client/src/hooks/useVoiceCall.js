import { useEffect, useState, useSyncExternalStore } from 'react'
import { createCall } from '../components/voice/call'

const ACTIVE_EVERY_MS = 2000
// The service keeps no more than this, and closes the connection on huge messages.
const MAX_CODE = 20_000
const MAX_QUESTION = 8_000

// Only what the candidate can see: this service must not hold the answer it could give away.
function questionText({ title, prompt, examples, constraints }) {
  return [
    title,
    prompt,
    ...examples.map(({ input, output }) => `Example input: ${input}\nExample output: ${output}`),
    constraints && `Constraints: ${constraints}`,
  ].filter(Boolean).join('\n\n').slice(0, MAX_QUESTION)
}

// `room` holds everything the interviewer is told: { yText, language, interviewType, round,
// question, task }. `task` stands in for the question in an AI round, where `yText` is the
// open file. The guide, scorecard, stories, notes and reference solutions are never passed in.
export function useVoiceCall({ yText, language, interviewType, round, question, task }, bubbleRef) {
  const [call] = useState(createCall)
  const state = useSyncExternalStore(call.subscribe, call.getState)
  const inCall = state.phase === 'live' || state.phase === 'starting'

  useEffect(() => {
    call.connect()
    return call.dispose
  }, [call])

  useEffect(() => {
    const update = () => call.updateRoom(() => ({
      code: yText?.toString().slice(0, MAX_CODE) ?? '',
      language,
      interviewType,
      round,
      question: task?.slice(0, MAX_QUESTION) ?? (question ? questionText(question) : ''),
    }))
    update()
    yText?.observe(update)
    return () => yText?.unobserve(update)
  }, [call, yText, language, interviewType, round, question, task])

  // Typing or drawing anywhere in the room means the person is busy, not stuck.
  useEffect(() => {
    if (!inCall) return undefined
    let last = 0
    function onActivity() {
      if (Date.now() - last < ACTIVE_EVERY_MS) return
      last = Date.now()
      call.active()
    }
    window.addEventListener('keydown', onActivity, true)
    window.addEventListener('pointerdown', onActivity, true)
    return () => {
      window.removeEventListener('keydown', onActivity, true)
      window.removeEventListener('pointerdown', onActivity, true)
    }
  }, [call, inCall])

  // Written straight to the element: re-rendering at 60 frames a second would slow the editor.
  useEffect(() => {
    if (!inCall) return undefined
    const bubble = bubbleRef.current
    let level = 0
    let frame = requestAnimationFrame(function draw() {
      level = Math.max(Math.min(1, Math.sqrt(call.level()) * 2), level * 0.88)
      bubble.style.setProperty('--level', level.toFixed(2))
      frame = requestAnimationFrame(draw)
    })
    return () => {
      cancelAnimationFrame(frame)
      bubble.style.removeProperty('--level')
    }
  }, [call, inCall, bubbleRef])

  return { ...state, call }
}
