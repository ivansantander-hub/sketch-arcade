/** All sounds are made here with oscillators and noise; there are no audio files. */
export class Sound {
  muted = false;
  private context: AudioContext | undefined;
  private noiseBuffer: AudioBuffer | undefined;
  private hum: { osc: OscillatorNode; filter: BiquadFilterNode; gain: GainNode } | undefined;

  /** Browsers only allow sound after a click, a key or a touch. */
  wake() {
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    try {
      this.context ??= new AudioContext();
      void this.context.resume();
    } catch {
      // no audio device: the games are silent
    }
  }

  tone(
    frequency: number,
    length = 0.25,
    volume = 0.13,
    type: OscillatorType = 'triangle',
    delay = 0,
    slideTo = frequency,
  ) {
    const c = this.context;
    if (!c || this.muted) return;
    const osc = c.createOscillator();
    const gain = c.createGain();
    const at = c.currentTime + delay;
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), at + length);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(c.destination);
    osc.start(at);
    osc.stop(at + length);
  }

  /** A rising row of notes. */
  chord(notes: number[], step = 0.08, volume = 0.13) {
    notes.forEach((note, i) => this.tone(note, 0.55, volume, 'triangle', i * step));
  }

  /** Scratches, splashes and crashes. */
  noise(length = 0.2, volume = 0.12, frequency = 1200) {
    const c = this.context;
    if (!c || this.muted) return;
    if (!this.noiseBuffer) {
      this.noiseBuffer = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = c.createBufferSource();
    const filter = c.createBiquadFilter();
    const gain = c.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + length);
    source.connect(filter).connect(gain).connect(c.destination);
    source.start();
    source.stop(c.currentTime + length);
  }

  /** One steady sound for engines and wind; volume 0 silences it. */
  engine(frequency: number, volume: number, type: OscillatorType = 'sawtooth') {
    const c = this.context;
    if (!c) return;
    if (!this.hum) {
      const osc = c.createOscillator();
      const filter = c.createBiquadFilter();
      const gain = c.createGain();
      filter.type = 'lowpass';
      filter.frequency.value = 520;
      gain.gain.value = 0;
      osc.connect(filter).connect(gain).connect(c.destination);
      osc.start();
      this.hum = { osc, filter, gain };
    }
    this.hum.osc.type = type;
    this.hum.osc.frequency.setTargetAtTime(frequency, c.currentTime, 0.05);
    this.hum.gain.gain.setTargetAtTime(this.muted ? 0 : volume, c.currentTime, 0.08);
  }
}
