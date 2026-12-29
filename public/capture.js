// Runs on the audio thread: passes microphone samples on with the exact time they arrived.
class Capture extends AudioWorkletProcessor {
  constructor() { super(); this.buffer = new Float32Array(2048); this.filled = 0; }
  process(inputs) {
    const input = inputs[0][0];
    if (input) {
      if (!this.filled) this.at = currentTime;
      this.buffer.set(input, this.filled);
      this.filled += input.length;
      if (this.filled >= this.buffer.length) { this.port.postMessage({ at: this.at, samples: this.buffer.slice() }); this.filled = 0; }
    }
    return true;
  }
}
registerProcessor('capture', Capture);
