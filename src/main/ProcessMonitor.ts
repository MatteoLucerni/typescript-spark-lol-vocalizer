import { execFile } from 'child_process';
import https from 'https';
import type { ProcessState } from '../shared/bridge';
import { kClientProcess, kGameProcess, parseTasklist } from './processList';

const kClientPollMs = 2000;
const kIdlePollMs = 4000;
const kGamePollMs = 5000;
const kCommandTimeoutMs = 5000;
const kLiveClientTimeoutMs = 1500;
const kFirstPollWaitMs = 8000;

function run(command: string, args: string[]): Promise<string | null> {
  return new Promise(resolve => {
    execFile(command, args, { windowsHide: true, timeout: kCommandTimeoutMs, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => {
      resolve(error ? null : stdout);
    });
  });
}

function liveClientListening(): Promise<boolean> {
  return new Promise(resolve => {
    const request = https.request({
      host: '127.0.0.1',
      port: 2999,
      path: '/liveclientdata/gamestats',
      method: 'GET',
      rejectUnauthorized: false,
      timeout: kLiveClientTimeoutMs,
    }, response => {
      response.resume();
      resolve(true);
    });
    request.on('timeout', () => request.destroy(new Error('timeout')));
    request.on('error', () => resolve(false));
    request.end();
  });
}

export function clientCommandLine(): Promise<string | null> {
  if (process.platform !== 'win32') {
    return Promise.resolve(null);
  }
  return run('powershell.exe', [
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    '(Get-CimInstance Win32_Process -Filter "Name=\'LeagueClientUx.exe\'" | Select-Object -First 1).CommandLine',
  ]).then(output => output?.trim() || null);
}

export function processPollDelay(state: ProcessState): number {
  if (state.gameRunning) {
    return kGamePollMs;
  }
  return state.clientRunning ? kClientPollMs : kIdlePollMs;
}

export class ProcessMonitor {
  private state: ProcessState = { clientRunning: false, gameRunning: false };
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running = false;
  private markChecked: () => void = () => undefined;
  private readonly checked = new Promise<void>(resolve => {
    this.markChecked = resolve;
  });

  constructor(private readonly onChange: (state: ProcessState) => void) {}

  public get current(): ProcessState {
    return this.state;
  }

  public async checkedState(waitMs = kFirstPollWaitMs): Promise<ProcessState> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<void>(resolve => {
      timer = setTimeout(resolve, waitMs);
    });
    await Promise.race([this.checked, timeout]);
    clearTimeout(timer);
    return this.state;
  }

  public start(): void {
    if (this.running) {
      return;
    }
    this.running = true;
    void this.loop();
  }

  public stop(): void {
    this.running = false;
    clearTimeout(this.timer);
  }

  private async loop(): Promise<void> {
    if (process.platform !== 'win32') {
      this.markChecked();
      return;
    }
    await this.poll();
    if (this.running) {
      this.timer = setTimeout(() => void this.loop(), processPollDelay(this.state));
    }
  }

  private async poll(): Promise<void> {
    const output = await run('tasklist.exe', ['/FO', 'CSV', '/NH']);
    const names = output === null ? null : parseTasklist(output);
    const gameProcess = names?.has(kGameProcess) === true;
    const gameRunning = gameProcess && (this.state.gameRunning || await liveClientListening());
    if (names === null) {
      return;
    }
    const next = { clientRunning: names.has(kClientProcess), gameRunning };
    if (next.clientRunning !== this.state.clientRunning || next.gameRunning !== this.state.gameRunning) {
      this.state = next;
      this.onChange(next);
    }
    this.markChecked();
  }
}
