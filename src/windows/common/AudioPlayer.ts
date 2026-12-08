import type { AlertSound } from '../../shared/alerts';

export class AudioPlayer {
  private queue: AlertSound[] = [];
  private playing = false;
  private volume = 1;

  public setVolume(percent: number): void {
    this.volume = Math.min(1, Math.max(0, percent / 100));
  }

  public enqueue(sound: AlertSound): void {
    this.queue.push(sound);
    if (!this.playing) {
      this.playNext();
    }
  }

  private playNext(): void {
    const next = this.queue.shift();
    if (!next) {
      this.playing = false;
      return;
    }
    this.playing = true;
    if (next.filename) {
      this.playFile(next);
    } else {
      this.speak(next.text);
    }
  }

  private playFile(sound: AlertSound): void {
    const audio = new Audio(`assets/${sound.filename}`);
    audio.volume = this.volume;
    let settled = false;
    const settle = (fallbackToSpeech: boolean) => {
      if (settled) {
        return;
      }
      settled = true;
      if (fallbackToSpeech) {
        this.speak(sound.text);
      } else {
        this.playNext();
      }
    };
    audio.onended = () => settle(false);
    audio.onerror = () => settle(true);
    audio.play().catch(() => settle(true));
  }

  private speak(text: string): void {
    if (!('speechSynthesis' in window)) {
      console.error(`Speech synthesis unavailable, dropped alert: ${text}`);
      this.playNext();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.volume = this.volume;
    utterance.onend = () => this.playNext();
    utterance.onerror = event => {
      console.error(`Speech synthesis failed for "${text}"`, event.error);
      this.playNext();
    };
    window.speechSynthesis.speak(utterance);
  }
}
