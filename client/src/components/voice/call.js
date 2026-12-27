import micWorkletUrl from './micWorklet.js?url&no-inline'
import { createSpeaker } from './speaker'

const SERVICE_URL = 'ws://127.0.0.1:4517'
const CONNECT_TIMEOUT_MS = 10_000
const ROOM_UPDATE_MS = 300
const IN_CALL = ['starting', 'live']
const IDLE = {
  phase: 'connecting', // connecting | offline | loading | ready | mic | starting | live | denied | no-mic | lost | error | ended
  message: '',
  thinking: false,
  speaking: false,
  muted: false,
  captions: [], // { who: 'ai' | 'you', text, cut }
}

// One person's call with the interviewer on their own computer. Nothing here is shared:
// captions and audio stay out of the room's Yjs document.
export function createCall() {
  let state = IDLE
  let socket = null
  let ctx = null
  let stream = null
  let speaker = null
  let micLevel = 0
  let readRoom = null
  let roomTimer = null
  const listeners = new Set()

  function set(patch) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  }

  const inCall = () => IN_CALL.includes(state.phase)

  function send(message) {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
  }

  function releaseAudio() {
    speaker?.stop()
    stream?.getTracks().forEach((track) => track.stop())
    ctx?.close()
    speaker = stream = ctx = null
    micLevel = 0
  }

  function leave(phase, message = '') {
    send({ type: 'end' })
    releaseAudio()
    set({ phase, message, thinking: false, muted: false })
  }

  function connect() {
    set({ phase: 'connecting' })
    let ws
    try {
      ws = new WebSocket(SERVICE_URL)
    } catch { // Safari refuses a local address from an https page
      set({ phase: 'offline' })
      return
    }
    socket = ws
    const timeout = setTimeout(() => {
      if (ws.readyState === WebSocket.CONNECTING) ws.close()
    }, CONNECT_TIMEOUT_MS)
    ws.onmessage = ({ data }) => {
      if (ws === socket) receive(JSON.parse(data))
    }
    ws.onclose = () => {
      clearTimeout(timeout)
      if (ws !== socket) return
      socket = null
      if (inCall()) leave('lost')
      else if (['connecting', 'loading', 'ready', 'mic'].includes(state.phase)) leave('offline')
    }
  }

  function receive(message) {
    if (message.type === 'status' && ['loading', 'ready'].includes(message.state)) {
      set({ phase: message.state })
      return
    }
    if (!inCall()) return
    if (message.type === 'status') set({ thinking: message.state === 'thinking' })
    if (message.type === 'heard') caption('you', message.text)
    if (message.type === 'say') speaker.say(message.text, message.audio)
    if (message.type === 'interrupt' && speaker.stop()) {
      set({ captions: state.captions.with(-1, { ...state.captions.at(-1), cut: true }) })
    }
    if (message.type === 'error') leave('error', message.message)
  }

  function caption(who, text) {
    const last = state.captions.at(-1)
    const captions = last?.who === who && !last.cut
      ? state.captions.with(-1, { who, text: `${last.text} ${text}` })
      : [...state.captions, { who, text }]
    set({ captions })
  }

  async function start() {
    if (!socket) {
      connect()
      return
    }
    set({ phase: 'mic', captions: [] })
    const audio = new AudioContext()
    ctx = audio
    let mic
    try {
      mic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      await audio.audioWorklet.addModule(micWorkletUrl)
    } catch (err) {
      mic?.getTracks().forEach((track) => track.stop())
      if (ctx === audio) leave(err.name === 'NotAllowedError' ? 'denied' : 'no-mic')
      return
    }
    if (ctx !== audio) { // left while the browser was asking
      mic.getTracks().forEach((track) => track.stop())
      return
    }
    stream = mic
    stream.getAudioTracks()[0].onended = () => leave('no-mic')
    speaker = createSpeaker(audio, {
      onSentence(text) {
        set({ phase: 'live', speaking: true })
        caption('ai', text)
      },
      onIdle: () => set({ speaking: false }),
    })
    const worklet = new AudioWorkletNode(audio, 'mic', { numberOfOutputs: 0, channelCount: 1, channelCountMode: 'explicit' })
    worklet.port.onmessage = ({ data }) => {
      if (ctx !== audio) return
      micLevel = data.level
      if (socket?.readyState === WebSocket.OPEN) socket.send(data.pcm)
    }
    audio.createMediaStreamSource(mic).connect(worklet)
    set({ phase: 'starting' })
    send({ type: 'start', room: readRoom() })
  }

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getState: () => state,
    level: () => (state.speaking ? speaker.level() : micLevel),
    start,
    connect,
    end: () => leave('ended'),
    ask: (event) => send({ type: event }),
    active: () => inCall() && send({ type: 'active' }),
    mute(muted) {
      stream.getAudioTracks()[0].enabled = !muted
      send({ type: 'mute', on: muted })
      set({ muted })
    },
    updateRoom(read) {
      readRoom = read
      if (roomTimer || !inCall()) return
      roomTimer = setTimeout(() => {
        roomTimer = null
        if (inCall()) send({ type: 'room', room: readRoom() })
      }, ROOM_UPDATE_MS)
    },
    dispose() {
      const ws = socket
      socket = null
      ws?.close()
      clearTimeout(roomTimer)
      roomTimer = null
      releaseAudio()
      state = IDLE
    },
  }
}
