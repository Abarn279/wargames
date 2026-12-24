export interface ToneOptions {
  type: OscillatorType;
  from: number;
  to?: number;
  seconds: number;
  volume: number;
  /** Seconds from now, or an absolute time when it is later than the audio clock. */
  at?: number;
  attack?: number;
}

export interface HissOptions {
  from: number;
  to?: number;
  sharpness: number;
  seconds: number;
  volume: number;
  at?: number;
}

const SILENCE = 0.0006;

export const noteFrequency = (midiNote: number): number => 440 * 2 ** ((midiNote - 69) / 12);

/** Plays single synthesised notes and bursts of filtered noise into one output. */
export class Synth {
  constructor(
    private readonly context: AudioContext,
    private readonly output: AudioNode,
    private readonly noise: AudioBuffer,
    private readonly echo?: AudioNode,
  ) {}

  get now(): number {
    return this.context.currentTime;
  }

  tone({ type, from, to = from, seconds, volume, at = 0, attack = 0.005 }: ToneOptions): void {
    const start = Math.max(this.now, at);
    const oscillator = this.context.createOscillator();
    const envelope = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    if (to !== from) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + seconds);
    }
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + attack);
    envelope.gain.exponentialRampToValueAtTime(SILENCE, start + seconds);
    oscillator.connect(envelope).connect(this.output);
    if (this.echo) envelope.connect(this.echo);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.05);
  }

  hiss({ from, to = from, sharpness, seconds, volume, at = 0 }: HissOptions): void {
    const start = Math.max(this.now, at);
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const envelope = this.context.createGain();
    source.buffer = this.noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = sharpness;
    filter.frequency.setValueAtTime(from, start);
    filter.frequency.exponentialRampToValueAtTime(to, start + seconds);
    envelope.gain.setValueAtTime(volume, start);
    envelope.gain.exponentialRampToValueAtTime(SILENCE, start + seconds);
    source.connect(filter).connect(envelope).connect(this.output);
    source.start(start, Math.random() * 0.5);
    source.stop(start + seconds);
  }

  /** A struck bell: a fundamental with two inharmonic partials that die away sooner. */
  bell(midiNote: number, volume: number, at = 0): void {
    const pitch = noteFrequency(midiNote);
    this.tone({ type: 'sine', from: pitch, seconds: 2.4, volume, at });
    this.tone({ type: 'sine', from: pitch * 2.76, seconds: 1.1, volume: volume * 0.4, at });
    this.tone({ type: 'sine', from: pitch * 5.4, seconds: 0.4, volume: volume * 0.2, at });
  }
}
