const WebSocket = require('ws')
const { INSTRUCTIONS, EVENTS } = require('./prompts')

const REALTIME_URL = 'wss://api.openai.com/v1/realtime?model=gpt-realtime-2.1'
const PCM_24K = { type: 'audio/pcm', rate: 24000 } // the only PCM rate the API accepts
const BYTES_PER_MS = 48
const FRAME_BYTES = 1024 // 32 ms of 16 kHz, 16-bit audio from the browser
const LIMITS = { language: 40, interviewType: 40, round: 40, question: 8000, code: 20000 }
const SILENCE_MS = 75_000
const TYPING_PAUSE_MS = 10_000

const SESSION = {
  type: 'realtime',
  instructions: INSTRUCTIONS,
  output_modalities: ['audio'],
  max_output_tokens: 1024,
  // Every reply is billed for the conversation so far, so old turns are dropped.
  truncation: { type: 'retention_ratio', retention_ratio: 0.8, token_limits: { post_instructions: 12000 } },
  audio: {
    input: {
      format: PCM_24K,
      noise_reduction: { type: 'near_field' },
      transcription: { model: 'gpt-transcribe', language: 'en' },
      // Replies are requested here, after the latest code has been added.
      turn_detection: { type: 'semantic_vad', create_response: false, interrupt_response: true },
    },
    output: { format: PCM_24K, voice: 'cedar' },
  },
}

// Two samples in, three out, with straight lines between them.
function createUpsampler() {
  let previous = 0
  return (pcm) => {
    const out = Buffer.alloc((pcm.length / 2) * 3)
    for (let i = 0, o = 0; i < pcm.length; i += 4, o += 6) {
      const a = pcm.readInt16LE(i)
      const b = pcm.readInt16LE(i + 2)
      out.writeInt16LE(Math.round(previous + (a - previous) * (2 / 3)), o)
      out.writeInt16LE(Math.round(a + (b - a) / 3), o + 2)
      out.writeInt16LE(b, o + 4)
      previous = b
    }
    return out
  }
}

// One interview on OpenAI's Realtime API, speaking the same messages to the browser
// as the local service in voice/. `onEnd` runs once when OpenAI's side is gone.
function createRealtimeCall({ key, url = REALTIME_URL, send, onEnd, silenceMs = SILENCE_MS }) {
  const upstream = new WebSocket(url, { headers: { Authorization: `Bearer ${key}` } })
  const upsample = createUpsampler()
  const room = {}
  let sentRoom = {}
  let responding = false
  let replyWaiting = false
  let playing = null // { itemId, startedAt, ms } of the reply being heard
  let droppedItem = null
  let transcript = ''
  let speaking = false
  let muted = false
  let hints = 0
  let lastVoice = Date.now()
  let lastActive = 0
  let brokeSilence = false
  let ended = false

  const tell = (event) => upstream.readyState === WebSocket.OPEN && upstream.send(JSON.stringify(event))

  function end(message) {
    if (ended) return
    ended = true
    clearInterval(silenceTimer)
    upstream.close()
    onEnd(message)
  }

  function requestReply(event) {
    const changed = Object.fromEntries(Object.entries(room).filter(([k, v]) => sentRoom[k] !== v))
    const message = {
      ...(event && { event: EVENTS[event] }),
      ...(event === 'hint' && { hint_number: hints }),
      ...(Object.keys(changed).length > 0 && { room: changed }),
    }
    sentRoom = { ...room }
    if (Object.keys(message).length > 0) {
      tell({
        type: 'conversation.item.create',
        item: { type: 'message', role: 'user', content: [{ type: 'input_text', text: JSON.stringify(message) }] },
      })
    }
    send({ type: 'status', state: 'thinking' })
    // The API refuses a second reply while one is in progress.
    if (responding) replyWaiting = true
    else createReply()
  }

  function createReply() {
    responding = true
    replyWaiting = false
    tell({ type: 'response.create' })
  }

  // Stops what the person is hearing, and tells the model how much of it they heard.
  function stopPlayback() {
    transcript = ''
    if (!playing) return
    droppedItem = playing.itemId
    const heardMs = Date.now() - playing.startedAt
    if (heardMs < playing.ms) {
      send({ type: 'interrupt' })
      tell({ type: 'conversation.item.truncate', item_id: playing.itemId, content_index: 0, audio_end_ms: heardMs })
    }
    playing = null
  }

  function play({ item_id: itemId, delta }) {
    if (playing?.itemId !== itemId) playing = { itemId, startedAt: Date.now(), ms: 0 }
    playing.ms += Buffer.byteLength(delta, 'base64') / BYTES_PER_MS
    lastVoice = playing.startedAt + playing.ms
    send({ type: 'say', text: transcript, audio: delta })
    transcript = ''
  }

  function receive(event) {
    if (event.item_id && event.item_id === droppedItem) return
    switch (event.type) {
      case 'session.updated':
        requestReply('start')
        break
      case 'input_audio_buffer.speech_started':
        speaking = true
        brokeSilence = false
        stopPlayback()
        break
      case 'input_audio_buffer.speech_stopped':
        speaking = false
        lastVoice = Date.now()
        break
      case 'input_audio_buffer.committed':
        send({ type: 'heard', id: event.item_id, text: '…' }) // holds its place: the transcript comes later
        requestReply()
        break
      case 'conversation.item.input_audio_transcription.completed':
        send({ type: 'heard', id: event.item_id, text: event.transcript })
        break
      case 'conversation.item.input_audio_transcription.failed':
        send({ type: 'heard', id: event.item_id, text: '(could not be written down)' })
        break
      case 'response.output_audio_transcript.delta':
        transcript += event.delta
        break
      case 'response.output_audio.delta':
        play(event)
        break
      case 'response.done':
        responding = false
        if (event.response.status === 'failed') {
          // The code only: a message could quote the conversation.
          console.error('[voice] reply failed:', event.response.status_details?.error?.code)
          end('The voice service could not answer. Try again later.')
          return
        }
        if (transcript) send({ type: 'say', text: transcript, audio: '' })
        transcript = ''
        if (replyWaiting) createReply()
        else send({ type: 'status', state: 'listening' })
        break
      case 'error':
        console.error('[voice] error event:', event.error?.code ?? event.error?.type)
    }
  }

  upstream.on('open', () => tell({ type: 'session.update', session: SESSION }))
  upstream.on('message', (data) => receive(JSON.parse(data)))
  upstream.on('error', (error) => console.error('[voice] connection failed:', error.message))
  upstream.on('close', () => end('The connection to the voice service was lost. Start the interview again.'))

  const silenceTimer = setInterval(() => {
    const now = Date.now()
    if (brokeSilence || muted || speaking || responding) return
    if (now - lastVoice < silenceMs || now - lastActive < TYPING_PAUSE_MS) return
    brokeSilence = true
    requestReply('silence')
  }, Math.min(1000, silenceMs))

  return {
    hear(pcm) {
      if (pcm.length === FRAME_BYTES) tell({ type: 'input_audio_buffer.append', audio: upsample(pcm).toString('base64') })
    },
    update(next) {
      for (const [name, max] of Object.entries(LIMITS)) {
        if (next?.[name] != null) room[name] = String(next[name]).slice(0, max)
      }
    },
    active() { lastActive = Date.now() },
    mute(on) {
      muted = on
      lastVoice = Date.now()
    },
    ask(event) {
      if (event === 'hint') hints += 1
      brokeSilence = false
      stopPlayback()
      if (responding) tell({ type: 'response.cancel' })
      requestReply(event)
    },
    close() {
      ended = true
      clearInterval(silenceTimer)
      upstream.close()
    },
  }
}

module.exports = { createRealtimeCall, createUpsampler }
