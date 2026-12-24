import { SONGS, type Song, type SongName } from './songs';
import { noteFrequency, type Synth } from './Synth';

const PULSES_PER_BAR = 12;
const PULSES_PER_SONG = 48;
const LOOKAHEAD_SECONDS = 0.2;
const TICK_MILLISECONDS = 60;

/**
 * Loops one song, adding a layer for every lamp the player has relit:
 * plucks and pad, then bass, then drums, then the melody.
 */
export class MusicPlayer {
  private songName: SongName = 'sea';
  private pulse = 0;
  private nextPulseTime: number;

  constructor(
    private readonly synth: Synth,
    private readonly isRunning: () => boolean,
    private readonly lampsLit: () => number,
  ) {
    this.nextPulseTime = synth.now + 0.1;
    setInterval(() => this.scheduleAhead(), TICK_MILLISECONDS);
  }

  play(name: SongName): void {
    if (name === this.songName) return;
    this.songName = name;
    this.pulse = 0;
    this.nextPulseTime = Math.max(this.nextPulseTime, this.synth.now + 0.15);
  }

  /** Queues notes slightly early on the audio clock, so rhythm survives a slow frame. */
  private scheduleAhead(): void {
    if (!this.isRunning()) return;
    const { now } = this.synth;
    if (this.nextPulseTime < now - 0.5) this.nextPulseTime = now + 0.05;
    while (this.nextPulseTime < now + LOOKAHEAD_SECONDS) {
      const song = SONGS[this.songName];
      this.playPulse(song, this.pulse % PULSES_PER_SONG, this.nextPulseTime);
      this.nextPulseTime += 60 / song.beatsPerMinute / 3;
      this.pulse++;
    }
  }

  private playPulse(song: Song, pulse: number, at: number): void {
    const layers = song.alwaysFull ? 3 : this.lampsLit();
    const root = song.roots[Math.floor(pulse / PULSES_PER_BAR)];
    const pulseInBar = pulse % PULSES_PER_BAR;

    this.playPicking(song, root, pulseInBar, layers, at);
    if (pulseInBar === 0) this.playPad(song, root, at);
    if (layers >= 1) this.playBass(song, root, pulseInBar, at);
    if (layers >= 2 && !song.sparse) this.playDrums(song, pulseInBar, at);
    if (layers >= 3 || song.sparse) this.playMelody(song, pulse, at);
  }

  private playPicking(song: Song, root: number, pulse: number, layers: number, at: number): void {
    if (song.sparse && pulse % 3 !== 0) return;
    if (layers === 0 && pulse % 2 !== 0) return;
    const from = noteFrequency(root + 12 + song.picking[pulse % 6]);
    this.synth.tone({ type: 'triangle', from, seconds: 0.5, volume: pulse % 3 ? 0.07 : 0.12, at });
  }

  private playPad(song: Song, root: number, at: number): void {
    const seconds = (60 / song.beatsPerMinute) * 4.6;
    for (const interval of [0, 7, 12]) {
      const from = noteFrequency(root + interval);
      this.synth.tone({ type: 'sine', from, seconds, volume: 0.055, at, attack: 0.4 });
    }
  }

  private playBass(song: Song, root: number, pulse: number, at: number): void {
    const plays = pulse === 0 || pulse === 6 || (song.urgent && pulse % 3 === 0);
    if (!plays) return;
    const from = noteFrequency(root - 12);
    this.synth.tone({ type: 'triangle', from, seconds: 0.55, volume: 0.26, at });
  }

  private playDrums(song: Song, pulse: number, at: number): void {
    if (pulse === 0 || pulse === 6) {
      this.synth.tone({ type: 'sine', from: 120, to: 45, seconds: 0.16, volume: 0.32, at });
    }
    if (pulse % 3 === 2 || pulse === 3 || pulse === 9) {
      const from = song.urgent ? 3000 : 5200;
      this.synth.hiss({ from, sharpness: 1.2, seconds: 0.06, volume: 0.07, at });
    }
  }

  private playMelody(song: Song, pulse: number, at: number): void {
    for (const [notePulse, note] of song.melody) {
      if (notePulse !== pulse) continue;
      const lead = noteFrequency(note);
      const shimmer = noteFrequency(note + 12);
      this.synth.tone({ type: 'sine', from: lead, seconds: 0.85, volume: 0.15, at, attack: 0.03 });
      this.synth.tone({
        type: 'triangle',
        from: shimmer,
        seconds: 0.4,
        volume: 0.03,
        at,
        attack: 0.02,
      });
    }
  }
}
