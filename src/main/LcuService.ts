import https from 'https';
import type { LcuMethod, LcuResponse } from '../shared/bridge';
import { LcuCredentials, lcuAuthHeader, parseLcuCredentials } from '../background/services/lcu';
import { clientCommandLine } from './ProcessMonitor';

const kRequestTimeoutMs = 4000;
const kPollMs = 1000;
const kLookupIntervalMs = 5000;

interface RawResponse {
  status: number | null;
  data: string;
}

function send(credentials: LcuCredentials, method: LcuMethod, path: string, body: string | null): Promise<RawResponse> {
  return new Promise(resolve => {
    const request = https.request({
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
  private timer: ReturnType<typeof setInterval> | undefined;
  private polling = false;
  private lastLookup = 0;

  constructor(
    private readonly onPhase: (phase: string) => void,
    private readonly onSession: (raw: string) => void,
  ) {}

  public setClientRunning(running: boolean): void {
    clearInterval(this.timer);
    this.timer = undefined;
    this.credentials = null;
    this.lastLookup = 0;
    this.phase = null;
    if (running) {
      this.timer = setInterval(() => void this.poll(), kPollMs);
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
    const response = await send(credentials, method, path, body);
    if (response.status === null) {
      this.credentials = null;
    }
    return response;
  }

  private async ensureCredentials(): Promise<LcuCredentials | null> {
    if (!this.credentials && Date.now() - this.lastLookup >= kLookupIntervalMs) {
      this.lastLookup = Date.now();
      const commandLine = await clientCommandLine();
      this.credentials = commandLine ? parseLcuCredentials(commandLine) : null;
    }
    return this.credentials;
  }

  private async poll(): Promise<void> {
    if (this.polling) {
      return;
    }
    this.polling = true;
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
    } finally {
      this.polling = false;
    }
  }
}
