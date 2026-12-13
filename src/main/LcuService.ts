import https from 'https';
import type { LcuMethod, LcuResponse } from '../shared/bridge';
import { LcuCredentials, lcuAuthHeader, parseLcuCredentials } from '../background/services/lcu';
import { clientCommandLine } from './ProcessMonitor';

const kRequestTimeoutMs = 4000;
const kPollMs = 1000;
const kInGamePollMs = 5000;
const kInGamePhases: ReadonlySet<string> = new Set(['InProgress']);
const kLookupIntervalMs = 5000;
const kMaxLookupIntervalMs = 30000;

export function lcuPollDelay(phase: string | null): number {
  return phase !== null && kInGamePhases.has(phase) ? kInGamePollMs : kPollMs;
}

export function lookupDelay(failures: number): number {
  return Math.min(kMaxLookupIntervalMs, kLookupIntervalMs * 2 ** Math.max(0, failures));
}

function createAgent(): https.Agent {
  return new https.Agent({ keepAlive: true, maxSockets: 2 });
}

interface RawResponse {
  status: number | null;
  data: string;
}

function send(agent: https.Agent, credentials: LcuCredentials, method: LcuMethod, path: string, body: string | null): Promise<RawResponse> {
  return new Promise(resolve => {
    const request = https.request({
      agent,
      host: '127.0.0.1',
      port: Number(credentials.port),
      path,
      method,
      headers: {
        Authorization: lcuAuthHeader(credentials.token),
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      rejectUnauthorized: false,
      timeout: kRequestTimeoutMs,
    }, response => {
      const chunks: Buffer[] = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => resolve({ status: response.statusCode ?? null, data: Buffer.concat(chunks).toString('utf8') }));
      response.on('error', () => resolve({ status: null, data: '' }));
    });
    request.on('timeout', () => request.destroy(new Error('timeout')));
    request.on('error', () => resolve({ status: null, data: '' }));
    if (body !== null) {
      request.write(body);
    }
    request.end();
  });
}

function parsePhase(data: string): string | null {
  try {
    const phase = JSON.parse(data) as unknown;
    return typeof phase === 'string' ? phase : null;
  } catch {
    return null;
  }
}

export class LcuService {
  private credentials: LcuCredentials | null = null;
  private phase: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;
  private lastLookup = 0;
  private lookupFailures = 0;
  private agent = createAgent();

  constructor(
    private readonly onPhase: (phase: string) => void,
    private readonly onSession: (raw: string) => void,
  ) {}

  public setClientRunning(running: boolean): void {
    clearTimeout(this.timer);
    this.timer = undefined;
    this.credentials = null;
    this.lastLookup = 0;
    this.lookupFailures = 0;
    this.phase = null;
    this.agent.destroy();
    this.agent = createAgent();
    this.generation += 1;
    if (running) {
      void this.tick(this.generation);
    }
  }

  public async request(method: LcuMethod, path: string, body: string | null): Promise<LcuResponse> {
    const response = await this.call(method, path, body);
    if (response.status === null || response.status >= 300) {
      console.error(`LCU ${method} ${path} failed`, response.status);
    }
    return { ok: response.status !== null && response.status < 300, data: response.data };
  }

  private async call(method: LcuMethod, path: string, body: string | null): Promise<RawResponse> {
    const credentials = await this.ensureCredentials();
    if (!credentials) {
      return { status: null, data: '' };
    }
    const response = await send(this.agent, credentials, method, path, body);
    if (response.status === null) {
      this.credentials = null;
      this.lookupFailures += 1;
    } else {
      this.lookupFailures = 0;
    }
    return response;
  }

  private async ensureCredentials(): Promise<LcuCredentials | null> {
    if (!this.credentials && Date.now() - this.lastLookup >= lookupDelay(this.lookupFailures - 1)) {
      this.lastLookup = Date.now();
      const commandLine = await clientCommandLine();
      this.credentials = commandLine ? parseLcuCredentials(commandLine) : null;
      if (!this.credentials) {
        this.lookupFailures += 1;
      }
    }
    return this.credentials;
  }

  private async tick(generation: number): Promise<void> {
    await this.poll();
    if (generation === this.generation) {
      this.timer = setTimeout(() => void this.tick(generation), lcuPollDelay(this.phase));
    }
  }

  private async poll(): Promise<void> {
    try {
      const response = await this.call('GET', '/lol-gameflow/v1/gameflow-phase', null);
      const phase = response.status === 200 ? parsePhase(response.data) : null;
      if (phase && phase !== this.phase) {
        this.phase = phase;
        this.onPhase(phase);
      }
      if (this.phase === 'ChampSelect') {
        const session = await this.call('GET', '/lol-champ-select/v1/session', null);
        if (session.status === 200) {
          this.onSession(session.data);
        }
      }
    } catch (error) {
      console.error('LCU poll failed', error);
    }
  }
}
