import type { AudioEngine } from '../audio/AudioEngine';
import type { Controls } from '../input/Controls';
import type { Choice, Line } from '../story/dialogue';
import { find, setShown } from './dom';

const LETTERS_PER_SECOND = 52;
const LETTERS_PER_BLIP = 3;

/** Types out conversations a letter at a time, and offers choices. */
export class DialogueBox {
  private readonly box = find('#dialogue');
  private readonly speaker = find('#dialogue h3');
  private readonly text = find('#dialogue p');
  private readonly choices = find('#dialogue div');

  private line: Line | null = null;
  private queue: Line[] = [];
  private onClosed: (() => void) | undefined;
  private lettersShown = 0;

  constructor(
    private readonly controls: Controls,
    private readonly audio: AudioEngine,
  ) {
    this.box.addEventListener('click', () => this.advance());
  }

  get isOpen(): boolean {
    return this.line !== null;
  }

  open(lines: Line[], onClosed?: () => void): void {
    this.queue = [...lines];
    this.onClosed = onClosed;
    this.controls.forgetPresses();
    const needsPointer = lines.some((line) => line.choices);
    if (needsPointer && document.pointerLockElement) document.exitPointerLock();
    this.showNext();
  }

  /** Finishes the current line, or moves on to the next. */
  advance(): void {
    const { line, onClosed } = this;
    if (!line) return;
    if (this.lettersShown < line.text.length) {
      this.lettersShown = line.text.length;
      this.text.textContent = line.text;
      return;
    }
    if (line.choices) return;
    const isLast = this.queue.length === 0;
    this.showNext();
    line.then?.();
    if (isLast) onClosed?.();
  }

  update(realDt: number): void {
    if (!this.line) return;
    this.type(this.line, realDt);
    if (this.controls.consumeAny('use', 'attack', 'jump')) this.advance();
    this.controls.consumeAny('roll', 'pause');
  }

  private type({ text, speaker }: Line, realDt: number): void {
    const before = Math.floor(this.lettersShown);
    this.lettersShown = Math.min(text.length, this.lettersShown + realDt * LETTERS_PER_SECOND);
    const now = Math.floor(this.lettersShown);
    if (now === before) return;
    this.text.textContent = text.slice(0, now);
    if (now % LETTERS_PER_BLIP === 0) this.audio.play('talk', voiceOf(speaker));
  }

  private showNext(): void {
    this.line = this.queue.shift() ?? null;
    setShown(this.box, this.isOpen);
    if (!this.line) return;
    this.lettersShown = 0;
    this.speaker.textContent = this.line.speaker;
    this.text.textContent = '';
    this.choices.replaceChildren(...(this.line.choices ?? []).map((c) => this.createButton(c)));
  }

  private createButton({ label, choose }: Choice): HTMLButtonElement {
    const button = document.createElement('button');
    button.textContent = label;
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      this.queue = [];
      this.showNext();
      this.audio.play('select');
      choose();
    });
    return button;
  }
}

/** Everyone gets their own pitch, in hertz. */
const voiceOf = (speaker: string): number => 180 + ((speaker.length * 37) % 260);
