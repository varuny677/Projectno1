// Captures microphone audio in 100 ms chunks and forwards it as 16-bit PCM.
// The AudioContext is created at 16 kHz, which is the input rate Gemini Live expects.
class Pcm16Processor extends AudioWorkletProcessor {
  constructor() {
    super()
    this.buffer = []
  }

  process(inputs) {
    const input = inputs[0]
    if (!input || !input[0]) return true
    const channel = input[0]
    for (let i = 0; i < channel.length; i++) {
      const clamped = Math.max(-1, Math.min(1, channel[i]))
      this.buffer.push(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff)
      if (this.buffer.length >= 1600) {
        const pcm = new Int16Array(this.buffer)
        this.port.postMessage(pcm.buffer, [pcm.buffer])
        this.buffer = []
      }
    }
    return true
  }
}

registerProcessor('pcm16-processor', Pcm16Processor)
