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
  private writing: Promise<boolean> = Promise.resolve(true);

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
    this.writing = this.writing.then(() => this.writeNow(content));
    return this.writing;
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
