export const kClientProcess = 'leagueclientux.exe';
export const kGameProcess = 'league of legends.exe';

export function parseTasklist(output: string): Set<string> {
  const names = new Set<string>();
  for (const line of output.split(/\r?\n/)) {
    const match = /^"([^"]+)"/.exec(line.trim());
    if (match) {
      names.add(match[1].toLowerCase());
    }
  }
  return names;
}
