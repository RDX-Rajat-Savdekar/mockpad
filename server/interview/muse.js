// Meta's voice model, over one WebSocket for each conversation.
const { randomUUID } = require('crypto')
const WebSocket = require('ws')
const { createUpsampler } = require('../voice/realtime')

const MUSE_URL = 'wss://api.meta.ai/v1/voice/realtime'
const PCM = { type: 'audio/pcm', rate: 24000 }
const SILENCE = Buffer.alloc(1536).toString('base64') // 32 ms
const MAX_ITEM = 3500 // characters; one message may hold 1,024 tokens
const REPLY_MS = 5000 // a reply that has not begun by then was lost
const STALL_MS = 12_000 // a reply that has begun but sends nothing
const MAX_HISTORY = 26_000 // characters; 8,192 tokens

// The newest turns that fit, as Muse wants them. An older one is dropped whole.
function fitHistory(turns, max = MAX_HISTORY) {
  const kept = []
  let size = 0
  for (const { who, text } of [...turns].reverse()) {
    if (!text) continue
    size += text.length
    if (size > max) break
    const role = who === 'you' ? 'user' : 'assistant'
    // Muse refuses two turns of one side in a row, such as a reply after a silence.
    if (kept[0]?.role === role) kept[0].text = `${text} ${kept[0].text}`
    else kept.unshift({ role, text })
  }
  return kept
}

// One conversation with Muse. `on` gets: ready, partial, heard, turn, speaking, text, audio,
// said, done, interrupted, closed.
function openMuse({ replyMs = REPLY_MS, key, url = MUSE_URL, instructions, history = [], voice, patience, on }) {
  const ws = new WebSocket(url, { handshakeTimeout: 10_000 })
  const upsample = createUpsampler()
  let ready = false
  let closed = false
  let responding = false
  let waiting = false // a reply was asked for while another was still ending
  let speaking = false // the reply asked for has begun
  let talking = false // the person
  let dropping = false
  let watch = null
  let lastSent = 0

  const send = (type, fields = {}) => ws.readyState === WebSocket.OPEN
    && ws.send(JSON.stringify({ event_id: randomUUID(), type, message: { type, ...fields } }))
  const append = (audio) => {
    lastSent = Date.now()
    send('input_audio_buffer.append', { audio })
  }
  // Meta closes a connection that sends nothing for two minutes.
  const quiet = setInterval(() => ready && Date.now() - lastSent > 1000 && append(SILENCE), 1000)

  // Muse says nothing when it ignores a request, which it does while the person is talking.
  function ask(again = false) {
    responding = true
    send('response.create')
    clearTimeout(watch)
    watch = setTimeout(() => (again ? finish('dropped') : ask(true)), replyMs)
  }
  function stillComing() {
    clearTimeout(watch)
    watch = setTimeout(() => finish('dropped'), STALL_MS)
  }

  function finish(reason) {
    if (closed) return
    closed = true
    clearInterval(quiet)
    clearTimeout(opening)
    clearTimeout(watch)
    ws.terminate()
    on.closed?.(reason)
  }
  const opening = setTimeout(() => finish('timeout'), 12_000)

  function receive({ type, message = {} }) {
    switch (type) {
      case 'session.created':
        ready = true
        clearTimeout(opening)
        on.ready?.(message.session?.audio?.output?.voice)
        break
      case 'input_audio_buffer.speech_started':
        dropping = true
        talking = true
        waiting = false
        if (responding && !speaking) { // asked for, not begun: it will never come
          responding = false
          clearTimeout(watch)
        }
        on.interrupted?.()
        break
      case 'conversation.item.input_audio_transcription.delta': on.partial?.(message.item_id, message.delta); break
      case 'conversation.item.input_audio_transcription.completed': on.heard?.(message.item_id, message.transcript); break
      case 'input_audio_buffer.committed':
        talking = false
        on.turn?.(message.item_id)
        break
      case 'response.created':
        responding = true
        speaking = true
        dropping = talking
        stillComing()
        if (!talking) on.speaking?.()
        break
      case 'response.output_audio_transcript.delta': if (!dropping) on.text?.(message.delta); break
      case 'response.output_audio.delta':
        stillComing()
        if (!dropping) on.audio?.(message.delta)
        break
      case 'response.output_audio_transcript.done': on.said?.(message.transcript, dropping); break
      case 'response.done':
        responding = false
        speaking = false
        clearTimeout(watch)
        if (waiting) {
          waiting = false
          ask()
        } else on.done?.(message.response?.status)
        break
      case 'error': // the code only: a message could quote the conversation
        console.error('[interview] Muse error:', message.error?.code ?? message.error?.type)
        if (!ready) finish('refused')
        else if (responding && !speaking) finish('dropped')
    }
  }

  ws.on('open', () => ws.send(JSON.stringify({
    model: 'muse-realtime-voice-1.0',
    authorization: { access_token: key },
    session: {
      instructions,
      ...(history.length && { preseeded_history: fitHistory(history) }),
      max_output_tokens: 1024,
      audio: {
        input: {
          format: PCM,
          turn_detection: { create_response: false, vad_settings: { type: 'native_vad', endpointing_delay_ms: patience } },
        },
        output: { format: PCM, voice },
      },
    },
  })))
  ws.on('message', (data) => {
    let event
    try { event = JSON.parse(data) } catch { return }
    if (!closed) receive(event)
  })
  ws.on('error', () => finish('failed'))
  ws.on('close', () => finish('dropped'))

  return {
    hear: (pcm16k) => ready && append(upsample(pcm16k).toString('base64')),
    note: (text) => send('conversation.item.create', {
      item: { type: 'instruction', role: 'developer', content: [{ type: 'input_text', text: text.slice(0, MAX_ITEM) }] },
    }),
    reply() {
      if (talking) return // what they say next asks for a reply itself
      if (responding) waiting = true
      else ask()
    },
    hush() {
      dropping = true
      if (responding) send('response.cancel')
    },
    drop: () => finish('dropped'),
    close() {
      closed = true
      clearInterval(quiet)
      clearTimeout(opening)
      clearTimeout(watch)
      ws.close()
      setTimeout(() => ws.terminate(), 1000).unref()
    },
  }
}

module.exports = { openMuse, fitHistory }
