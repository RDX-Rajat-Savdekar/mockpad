const SAMPLE_RATE = 24000

// Plays sentences back to back and can stop at once.
export function createSpeaker(ctx, { onSentence, onIdle }) {
  const meter = ctx.createAnalyser()
  meter.fftSize = 512
  meter.connect(ctx.destination)
  const samples = new Float32Array(meter.fftSize)
  let queue = []
  let current = null

  function next() {
    current = null
    const sentence = queue.shift()
    if (!sentence) return onIdle()
    current = ctx.createBufferSource()
    current.buffer = sentence.buffer
    current.connect(meter)
    current.onended = next
    current.start()
    onSentence(sentence.text)
  }

  return {
    say(text, base64) {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      const pcm = new Int16Array(bytes.buffer)
      const buffer = ctx.createBuffer(1, Math.max(1, pcm.length), SAMPLE_RATE)
      buffer.getChannelData(0).set(Float32Array.from(pcm, (s) => s / 32768))
      queue.push({ text, buffer })
      if (!current) next()
    },
    // Returns whether a sentence was cut short.
    stop() {
      queue = []
      if (!current) return false
      current.onended = null
      current.stop()
      current = null
      onIdle()
      return true
    },
    level() {
      meter.getFloatTimeDomainData(samples)
      return Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length)
    },
  }
}
