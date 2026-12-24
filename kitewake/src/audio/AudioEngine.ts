import { MusicPlayer } from './MusicPlayer';
import type { SongName } from './songs';
import { SOUND_EFFECTS, type SoundName } from './soundEffects';
import { Synth } from './Synth';

const MASTER_VOLUME = 0.55;

/** Everything that only exists once the browser has let us make sound. */
interface AudioGraph {
  context: AudioContext;
  master: GainNode;
  effects: Synth;
  music: MusicPlayer;
  surf: GainNode;
}

/** Front door for all sound. Calls made before `unlock` are silently ignored. */
export class AudioEngine {
  private graph: AudioGraph | null = null;
  private muted = false;

  constructor(private readonly lampsLit: () => number) {}

  /** Browsers only allow sound after a click or tap, so call this from one. */
  unlock(): void {
    if (this.graph) void this.graph.context.resume();
    else this.graph = this.createGraph();
  }

  play(name: SoundName, variant = 0): void {
    if (this.graph) SOUND_EFFECTS[name](this.graph.effects, variant);
  }

  setMusic(song: SongName): void {
    this.graph?.music.play(song);
  }

  setSurfLoudness(loudness: number): void {
    if (this.graph) this.graph.surf.gain.value = loudness;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.graph) this.graph.master.gain.value = this.muted ? 0 : MASTER_VOLUME;
    return this.muted;
  }

  setSuspended(suspended: boolean): void {
    if (!this.graph) return;
    void (suspended ? this.graph.context.suspend() : this.graph.context.resume());
  }

  private createGraph(): AudioGraph {
    const context = new AudioContext();
    const gain = (value: number): GainNode => new GainNode(context, { gain: value });

    const master = gain(this.muted ? 0 : MASTER_VOLUME);
    master.connect(new DynamicsCompressorNode(context)).connect(context.destination);
    const musicBus = gain(0.42);
    const effectsBus = gain(0.8);
    musicBus.connect(master);
    effectsBus.connect(master);

    const noise = this.createNoise(context);
    const echo = this.createEcho(context, musicBus);
    const music = new MusicPlayer(
      new Synth(context, musicBus, noise, echo),
      () => context.state === 'running',
      this.lampsLit,
    );
    const effects = new Synth(context, effectsBus, noise);
    return { context, master, effects, music, surf: this.createSurf(context, noise, effectsBus) };
  }

  private createNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    return buffer;
  }

  /** A delay whose repeats grow duller and quieter. */
  private createEcho(context: AudioContext, output: AudioNode): AudioNode {
    const delay = new DelayNode(context, { maxDelayTime: 1, delayTime: 0.33 });
    const dulling = new BiquadFilterNode(context, { type: 'lowpass', frequency: 1900 });
    const feedback = new GainNode(context, { gain: 0.32 });
    delay.connect(dulling).connect(feedback).connect(delay);
    dulling.connect(output);
    return delay;
  }

  /** The sea itself: low noise that swells and falls back. */
  private createSurf(context: AudioContext, noise: AudioBuffer, output: AudioNode): GainNode {
    const source = new AudioBufferSourceNode(context, { buffer: noise, loop: true });
    const muffle = new BiquadFilterNode(context, { type: 'lowpass', frequency: 420 });
    const surf = new GainNode(context, { gain: 0.07 });
    const swell = new OscillatorNode(context, { frequency: 0.13 });
    const swellDepth = new GainNode(context, { gain: 0.035 });
    swell.connect(swellDepth).connect(surf.gain);
    source.connect(muffle).connect(surf).connect(output);
    swell.start();
    source.start();
    return surf;
  }
}
