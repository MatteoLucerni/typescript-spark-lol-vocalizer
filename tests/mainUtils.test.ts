import path from 'path';
import { describe, expect, it } from 'vitest';
import { resolveAppPath } from '../src/main/appPath';
import { kClientProcess, kGameProcess, parseTasklist } from '../src/main/processList';

describe('parseTasklist', () => {
  it('reads process names from tasklist CSV output', () => {
    const output = [
      '"System Idle Process","0","Services","0","8 K"',
      '"LeagueClientUx.exe","1234","Console","1","200,000 K"',
      '"League of Legends.exe","5678","Console","1","1,200,000 K"',
      '',
    ].join('\r\n');
    const names = parseTasklist(output);
    expect(names.has(kClientProcess)).toBe(true);
    expect(names.has(kGameProcess)).toBe(true);
    expect(names.has('system idle process')).toBe(true);
  });

  it('returns nothing for unexpected output', () => {
    expect(parseTasklist('INFO: No tasks are running which match the specified criteria.').size).toBe(0);
  });
});

describe('resolveAppPath', () => {
  const root = path.resolve('/app/dist');

  it('resolves files inside the app folder', () => {
    expect(resolveAppPath(root, '/desktop.html')).toBe(path.join(root, 'desktop.html'));
    expect(resolveAppPath(root, '/assets/voice/en/gold.mp3')).toBe(path.join(root, 'assets', 'voice', 'en', 'gold.mp3'));
    expect(resolveAppPath(root, '/assets/voice%20x.mp3')).toBe(path.join(root, 'assets', 'voice x.mp3'));
  });

  it('keeps traversal attempts inside the app folder and refuses invalid paths', () => {
    expect(resolveAppPath(root, '/../secret.txt')).toBe(path.join(root, 'secret.txt'));
    expect(resolveAppPath(root, '/%2e%2e/%2e%2e/secret.txt')).toBe(path.join(root, 'secret.txt'));
    expect(resolveAppPath(root, '/')).toBeNull();
    expect(resolveAppPath(root, '/%E0%A4%A')).toBeNull();
  });
});
