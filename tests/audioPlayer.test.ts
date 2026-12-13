import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { kAlerts } from '../src/shared/alerts';
import { AudioPlayer, kIdleSuspendMs } from '../src/windows/common/AudioPlayer';

class FakeSource {
  public buffer: unknown = null;
  public onended: (() => void) | null = null;
  public connect = vi.fn();
  public disconnect = vi.fn();
  public start = vi.fn(() => queueMicrotask(() => this.onended?.()));
}

class FakeContext {
  public state: AudioContextState = 'running';
  public destination = {};
  public sources: FakeSource[] = [];
  public decoded: ArrayBuffer[] = [];
  public resume = vi.fn(async () => {
    this.state = 'running';
  });
  public suspend = vi.fn(async () => {
    this.state = 'suspended';
  });
  public createGain() {
    return { gain: { value: 1 }, connect: vi.fn() };
  }
  public createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  public async decodeAudioData(data: ArrayBuffer) {
    this.decoded.push(data);
    return { duration: 1 };
  }
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe('AudioPlayer', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let missing: Set<string>;

  beforeEach(() => {
    missing = new Set();
    fetchMock = vi.fn(async (path: string) => ({
      ok: !missing.has(path),
      status: missing.has(path) ? 404 : 200,
      arrayBuffer: async () => new ArrayBuffer(8),
    }));
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('preloads the clips of the voice language and plays them from memory', async () => {
    const context = new FakeContext();
    const player = new AudioPlayer(() => context as unknown as AudioContext);
    player.setLanguage('it');
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(Object.keys(kAlerts).length);
    player.enqueue(kAlerts.cannonWave);
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(Object.keys(kAlerts).length);
    expect(context.sources).toHaveLength(1);
    expect(context.sources[0].start).toHaveBeenCalled();
  });

  it('falls back to the English clip when the language clip is missing', async () => {
    const context = new FakeContext();
    const player = new AudioPlayer(() => context as unknown as AudioContext);
    missing.add('assets/voice/de/gold.mp3');
    player.setLanguage('de');
    player.enqueue(kAlerts.gold);
    await flush();
    await flush();
    expect(fetchMock).toHaveBeenCalledWith('assets/voice/en/gold.mp3');
    expect(context.sources).toHaveLength(1);
  });

  it('plays queued callouts one after another', async () => {
    const context = new FakeContext();
    const player = new AudioPlayer(() => context as unknown as AudioContext);
    player.enqueue(kAlerts.redSpawn);
    player.enqueue(kAlerts.blueSpawn);
    await flush();
    await flush();
    expect(context.sources).toHaveLength(2);
  });

  it('keeps only the clips of the current language and skips repeated settings', async () => {
    const context = new FakeContext();
    const player = new AudioPlayer(() => context as unknown as AudioContext);
    player.setLanguage('it');
    player.setLanguage('it');
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(Object.keys(kAlerts).length);
    player.setLanguage('fr');
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(Object.keys(kAlerts).length * 2);
    expect(fetchMock).toHaveBeenLastCalledWith(expect.stringMatching(/^assets\/voice\/fr\//));
  });

  it('preloads only the clips it was given and creates no audio output until a clip plays', async () => {
    const factory = vi.fn(() => new FakeContext() as unknown as AudioContext);
    const player = new AudioPlayer(factory, ['banTurn', 'pickTurn']);
    player.setLanguage('en');
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(factory).not.toHaveBeenCalled();
  });

  it('suspends the audio output when idle and resumes it for the next clip', async () => {
    vi.useFakeTimers();
    try {
      const context = new FakeContext();
      const player = new AudioPlayer(() => context as unknown as AudioContext);
      player.enqueue(kAlerts.redSpawn);
      await vi.advanceTimersByTimeAsync(0);
      expect(context.sources).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(kIdleSuspendMs);
      expect(context.suspend).toHaveBeenCalledTimes(1);
      expect(context.state).toBe('suspended');
      player.enqueue(kAlerts.blueSpawn);
      await vi.advanceTimersByTimeAsync(0);
      expect(context.resume).toHaveBeenCalled();
      expect(context.sources).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });
});
