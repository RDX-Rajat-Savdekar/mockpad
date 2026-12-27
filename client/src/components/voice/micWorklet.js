/* global AudioWorkletProcessor, registerProcessor, sampleRate */

const TARGET_RATE = 16000
const FRAME = 512

// Averages the microphone down to 16 kHz and posts 32 ms frames of 16-bit samples.
// Resampling here because Firefox cannot open a microphone in a 16 kHz AudioContext.
class MicProcessor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.step = TARGET_RATE / sampleRate
    this.position = 0
    this.sum = 0
    this.count = 0
    this.frame = new Int16Array(FRAME)
    this.filled = 0
  }

  process([input]) {
    for (const sample of input[0] ?? []) {
      this.sum += sample
      this.count += 1
      this.position += this.step
      if (this.position < 1) continue
      this.position -= 1
      this.push(this.sum / this.count)
      this.sum = 0
      this.count = 0
    }
    return true
  }

  push(sample) {
    this.frame[this.filled++] = Math.max(-1, Math.min(1, sample)) * 32767
    if (this.filled < FRAME) return
    let energy = 0
    for (const s of this.frame) energy += s * s
    const level = Math.sqrt(energy / FRAME) / 32767
    this.port.postMessage({ pcm: this.frame.buffer, level }, [this.frame.buffer])
    this.frame = new Int16Array(FRAME)
    this.filled = 0
  }
}

registerProcessor('mic', MicProcessor)
