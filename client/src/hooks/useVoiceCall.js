import { useEffect, useState, useSyncExternalStore } from 'react'
import { createCall } from '../components/voice/call'
import { useQuestionFile } from './useQuestionFile'
import { useSharedValue } from './useSharedValue'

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

export function useVoiceCall({ yText, sharedMap, bubbleRef }) {
  const [call] = useState(createCall)
  const state = useSyncExternalStore(call.subscribe, call.getState)
  const questionId = useSharedValue(sharedMap, 'questionId')
  const { data: question } = useQuestionFile(questionId ? `prompt/${questionId}` : null)
  const inCall = state.phase === 'live' || state.phase === 'starting'

  useEffect(() => {
    call.connect()
    return call.dispose
  }, [call])

  useEffect(() => {
    const update = () => call.updateRoom(() => ({
      code: yText.toString().slice(0, MAX_CODE),
      language: sharedMap.get('language') ?? '',
      interviewType: sharedMap.get('interviewType') ?? '',
      question: question ? questionText(question) : '',
    }))
    update()
    yText.observe(update)
    sharedMap.observe(update)
    return () => {
      yText.unobserve(update)
      sharedMap.unobserve(update)
    }
  }, [call, yText, sharedMap, question])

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
