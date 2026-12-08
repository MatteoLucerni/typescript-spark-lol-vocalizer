import { execFile } from 'child_process';
import type { ProcessState } from '../shared/bridge';
import { kClientProcess, kGameProcess, parseTasklist } from './processList';

const kPollMs = 2000;
const kCommandTimeoutMs = 5000;

function run(command: string, args: string[]): Promise<string | null> {
  return new Promise(resolve => {
    execFile(command, args, { windowsHide: true, timeout: kCommandTimeoutMs, maxBuffer: 4 * 1024 * 1024 }, (error, stdout) => {
      resolve(error ? null : stdout);
    });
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

export class ProcessMonitor {
  private state: ProcessState = { clientRunning: false, gameRunning: false };
  private timer: ReturnType<typeof setInterval> | undefined;
  private polling = false;

  constructor(private readonly onChange: (state: ProcessState) => void) {}

  public get current(): ProcessState {
    return this.state;
  }

  public start(): void {
    void this.poll();
    this.timer = setInterval(() => void this.poll(), kPollMs);
  }

  public stop(): void {
    clearInterval(this.timer);
  }

  private async poll(): Promise<void> {
    if (this.polling || process.platform !== 'win32') {
      return;
    }
    this.polling = true;
    const output = await run('tasklist.exe', ['/FO', 'CSV', '/NH']);
    this.polling = false;
    if (output === null) {
      return;
    }
    const names = parseTasklist(output);
    const next = { clientRunning: names.has(kClientProcess), gameRunning: names.has(kGameProcess) };
    if (next.clientRunning !== this.state.clientRunning || next.gameRunning !== this.state.gameRunning) {
      this.state = next;
      this.onChange(next);
    }
  }
}
