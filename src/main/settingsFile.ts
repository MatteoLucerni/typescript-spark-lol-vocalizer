import { promises as fs } from 'fs';
import path from 'path';

const kLegacyExtensionFolder = 'nhdmcdjcongmcnildlkmnkefkgcmadldmkhgplog';
const kLegacyVersionFolder = '1.0.0';

function legacySettingsPath(): string | null {
  const localAppData = process.env.LOCALAPPDATA;
  return localAppData
    ? path.join(localAppData, 'Overwolf', 'Extensions', kLegacyExtensionFolder, kLegacyVersionFolder, 'alertSettings.json')
    : null;
}

async function readText(file: string): Promise<string | null> {
  try {
    return await fs.readFile(file, 'utf8');
  } catch {
    return null;
  }
}

export class SettingsFile {
  private latest: string | null = null;
  private flushing: Promise<boolean> | null = null;

  constructor(private readonly file: string) {}

  public async read(): Promise<string | null> {
    const current = await readText(this.file);
    if (current !== null) {
      return current;
    }
    const legacyPath = legacySettingsPath();
    return legacyPath ? readText(legacyPath) : null;
  }

  public write(content: string): Promise<boolean> {
    this.latest = content;
    if (!this.flushing) {
      this.flushing = this.flush().finally(() => {
        this.flushing = null;
      });
    }
    return this.flushing;
  }

  private async flush(): Promise<boolean> {
    let saved = true;
    while (this.latest !== null) {
      const content = this.latest;
      this.latest = null;
      saved = await this.writeNow(content);
    }
    return saved;
  }

  private async writeNow(content: string): Promise<boolean> {
    const temporary = `${this.file}.tmp`;
    try {
      await fs.mkdir(path.dirname(this.file), { recursive: true });
      await fs.writeFile(temporary, content, 'utf8');
      await fs.rename(temporary, this.file);
      return true;
    } catch (error) {
      console.error('Could not save settings', error);
      return false;
    }
  }
}
