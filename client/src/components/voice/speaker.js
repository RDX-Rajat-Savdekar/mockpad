const SAMPLE_RATE = 24000

// Plays pieces of speech without gaps and can stop at once.
export function createSpeaker(ctx, { onText, onIdle }) {
  const meter = ctx.createAnalyser()
  meter.fftSize = 512
  meter.connect(ctx.destination)
  const samples = new Float32Array(meter.fftSize)
  const playing = new Set()
  const texts = new Set() // timers that show each text when its audio is reached
  let endsAt = 0

  return {
    say(text, base64) {
      const startsAt = Math.max(ctx.currentTime, endsAt)
      if (text) {
        const timer = setTimeout(() => {
          texts.delete(timer)
          onText(text)
        }, (startsAt - ctx.currentTime) * 1000)
        texts.add(timer)
      }
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
      if (bytes.length === 0) return
      const pcm = new Int16Array(bytes.buffer)
      const buffer = ctx.createBuffer(1, pcm.length, SAMPLE_RATE)
      buffer.getChannelData(0).set(Float32Array.from(pcm, (s) => s / 32768))
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.connect(meter)
      source.onended = () => {
        playing.delete(source)
        if (playing.size === 0) onIdle()
      }
      source.start(startsAt)
      endsAt = startsAt + buffer.duration
      playing.add(source)
    },
    // Returns whether anything was cut short.
    stop() {
      texts.forEach(clearTimeout)
      texts.clear()
      if (playing.size === 0) return false
      for (const source of playing) {
        source.onended = null
        source.stop()
      }
      playing.clear()
      endsAt = 0
      onIdle()
      return true
    },
    level() {
      meter.getFloatTimeDomainData(samples)
      return Math.sqrt(samples.reduce((sum, s) => sum + s * s, 0) / samples.length)
    },
  }
}
