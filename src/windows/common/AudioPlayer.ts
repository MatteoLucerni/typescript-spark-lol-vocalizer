import type { AlertKey, AlertSound } from '../../shared/alerts';
import { kAlerts } from '../../shared/alerts';
import { VoiceLanguage, kDefaultVoiceLanguage, voiceFilePaths, voiceKeyFor } from '../../shared/voices';

const kResumeTimeoutMs = 500;
export const kIdleSuspendMs = 3000;

type AudioContextFactory = () => AudioContext | null;

function createAudioContext(): AudioContext | null {
  return typeof AudioContext === 'function' ? new AudioContext({ latencyHint: 'interactive' }) : null;
}

export class AudioPlayer {
  private queue: AlertSound[] = [];
  private playing = false;
  private volume = 1;
  private language: VoiceLanguage | null = null;
  private context: AudioContext | null = null;
  private gain: GainNode | null = null;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly clips = new Map<string, Promise<ArrayBuffer>>();

  public constructor(
    private readonly contextFactory: AudioContextFactory = createAudioContext,
    private readonly preloadKeys: readonly AlertKey[] = Object.keys(kAlerts) as AlertKey[],
  ) {}

  public setVolume(percent: number): void {
    this.volume = Math.min(1, Math.max(0, percent / 100));
    if (this.gain) {
      this.gain.gain.value = this.volume;
    }
  }

  public setLanguage(language: VoiceLanguage): void {
    if (language === this.language) {
      return;
    }
    this.language = language;
    this.clips.clear();
    this.warmUp();
  }

  public warmUp(): void {
    const language = this.currentLanguage;
    for (const key of this.preloadKeys) {
      void this.fetchClip(voiceFilePaths(language, key)[0]).catch(() => undefined);
    }
  }

  public enqueue(sound: AlertSound): void {
    clearTimeout(this.idleTimer);
    this.idleTimer = undefined;
    this.queue.push(sound);
    if (!this.playing) {
      this.playNext();
    }
  }

  private get currentLanguage(): VoiceLanguage {
    return this.language ?? kDefaultVoiceLanguage;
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

  private fetchClip(path: string): Promise<ArrayBuffer> {
    let clip = this.clips.get(path);
    if (!clip) {
      clip = fetch(path).then(response => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        return response.arrayBuffer();
      });
      const pending = clip;
      pending.catch(() => {
        if (this.clips.get(path) === pending) {
          this.clips.delete(path);
        }
      });
      this.clips.set(path, clip);
    }
    return clip;
  }

  private async decode(context: AudioContext, path: string): Promise<AudioBuffer> {
    const data = await this.fetchClip(path);
    return context.decodeAudioData(data.slice(0));
  }

  private playNext(): void {
    const next = this.queue.shift();
    if (!next) {
      this.playing = false;
      this.scheduleSuspend();
      return;
    }
    this.playing = true;
    const key = voiceKeyFor(next);
    void this.playFirstAvailable(key ? voiceFilePaths(this.currentLanguage, key) : [], next);
  }

  private scheduleSuspend(): void {
    const context = this.context;
    if (!context || this.idleTimer !== undefined) {
      return;
    }
    this.idleTimer = setTimeout(() => {
      this.idleTimer = undefined;
      if (!this.playing && context.state === 'running') {
        void context.suspend().catch(() => undefined);
      }
    }, kIdleSuspendMs);
  }

  private async playFirstAvailable(paths: string[], sound: AlertSound): Promise<void> {
    const context = this.output();
    if (context && this.gain && (await this.resume(context))) {
      for (const path of paths) {
        try {
          const buffer = await this.decode(context, path);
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
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<void>(resolve => {
        timer = setTimeout(resolve, kResumeTimeoutMs);
      });
      await Promise.race([context.resume().catch(() => undefined), timeout]);
      clearTimeout(timer);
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
