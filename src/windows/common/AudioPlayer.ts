import type { AlertSound } from '../../shared/alerts';
import { kAlerts } from '../../shared/alerts';
import { VoiceLanguage, kDefaultVoiceLanguage, voiceFilePaths, voiceKeyFor } from '../../shared/voices';

const kResumeTimeoutMs = 500;

type AudioContextFactory = () => AudioContext | null;

function createAudioContext(): AudioContext | null {
  return typeof AudioContext === 'function' ? new AudioContext({ latencyHint: 'interactive' }) : null;
}

export class AudioPlayer {
  private queue: AlertSound[] = [];
  private playing = false;
  private volume = 1;
  private language: VoiceLanguage = kDefaultVoiceLanguage;
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();

  public constructor(private readonly contextFactory: AudioContextFactory = createAudioContext) {}

  public setVolume(percent: number): void {
    this.volume = Math.min(1, Math.max(0, percent / 100));
    if (this.gain) {
      this.gain.gain.value = this.volume;
    }
  }

  public setLanguage(language: VoiceLanguage): void {
    this.language = language;
    this.warmUp();
  }

  public warmUp(): void {
    const context = this.output();
    if (!context) {
      return;
    }
    void context.resume().catch(() => undefined);
    for (const key of Object.keys(kAlerts)) {
      void this.load(voiceFilePaths(this.language, key)[0]).catch(() => undefined);
    }
  }

  public enqueue(sound: AlertSound): void {
    this.queue.push(sound);
    if (!this.playing) {
      this.playNext();
    }
  }

  private output(): AudioContext | null {
    if (!this.context) {
      this.context = this.contextFactory();
      if (this.context) {
        this.gain = this.context.createGain();
        this.gain.gain.value = this.volume;
        this.gain.connect(this.context.destination);
      }
    }
    return this.context;
  }

  private load(path: string): Promise<AudioBuffer> {
    let buffer = this.buffers.get(path);
    if (!buffer) {
      buffer = fetch(path)
        .then(response => {
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
          return response.arrayBuffer();
        })
        .then(data => {
          const context = this.output();
          if (!context) {
            throw new Error('Web Audio is unavailable');
          }
          return context.decodeAudioData(data);
        });
      buffer.catch(() => this.buffers.delete(path));
      this.buffers.set(path, buffer);
    }
    return buffer;
  }

  private playNext(): void {
    const next = this.queue.shift();
    if (!next) {
      this.playing = false;
      return;
    }
    this.playing = true;
    const key = voiceKeyFor(next);
    void this.playFirstAvailable(key ? voiceFilePaths(this.language, key) : [], next);
  }

  private async playFirstAvailable(paths: string[], sound: AlertSound): Promise<void> {
    const context = this.output();
    if (context && this.gain && (await this.resume(context))) {
      for (const path of paths) {
        try {
          const buffer = await this.load(path);
          await this.playBuffer(context, this.gain, buffer);
          this.playNext();
          return;
        } catch {
          console.warn(`Voice file unavailable: ${path}`);
        }
      }
    }
    for (const path of paths) {
      if (await this.playElement(path)) {
        this.playNext();
        return;
      }
    }
    console.error(`No voice file could be played for "${sound.text}"`);
    this.playNext();
  }

  private async resume(context: AudioContext): Promise<boolean> {
    if (context.state !== 'running') {
      const timeout = new Promise<void>(resolve => setTimeout(resolve, kResumeTimeoutMs));
      await Promise.race([context.resume().catch(() => undefined), timeout]);
    }
    return context.state === 'running';
  }

  private playBuffer(context: AudioContext, gain: GainNode, buffer: AudioBuffer): Promise<void> {
    return new Promise(resolve => {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.onended = () => {
        source.disconnect();
        resolve();
      };
      source.start();
    });
  }

  private playElement(path: string): Promise<boolean> {
    return new Promise(resolve => {
      const audio = new Audio(path);
      audio.volume = this.volume;
      audio.onended = () => resolve(true);
      audio.onerror = () => resolve(false);
      audio.play().catch(() => resolve(false));
    });
  }
}
