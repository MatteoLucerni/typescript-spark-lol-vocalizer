import type { AlertSound } from '../../shared/alerts';
import { VoiceLanguage, kDefaultVoiceLanguage, voiceFilePaths, voiceKeyFor } from '../../shared/voices';

export class AudioPlayer {
  private queue: AlertSound[] = [];
  private playing = false;
  private volume = 1;
  private language: VoiceLanguage = kDefaultVoiceLanguage;

  public setVolume(percent: number): void {
    this.volume = Math.min(1, Math.max(0, percent / 100));
  }

  public setLanguage(language: VoiceLanguage): void {
    this.language = language;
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
    const key = voiceKeyFor(next);
    this.playFirstAvailable(key ? voiceFilePaths(this.language, key) : [], next);
  }

  private playFirstAvailable(paths: string[], sound: AlertSound): void {
    const [path, ...fallbacks] = paths;
    if (!path) {
      console.error(`No voice file could be played for "${sound.text}"`);
      this.playNext();
      return;
    }
    const audio = new Audio(path);
    audio.volume = this.volume;
    let settled = false;
    const settle = (failed: boolean) => {
      if (settled) {
        return;
      }
      settled = true;
      if (failed) {
        console.warn(`Voice file unavailable: ${path}`);
        this.playFirstAvailable(fallbacks, sound);
      } else {
        this.playNext();
      }
    };
    audio.onended = () => settle(false);
    audio.onerror = () => settle(true);
    audio.play().catch(() => settle(true));
  }
}
