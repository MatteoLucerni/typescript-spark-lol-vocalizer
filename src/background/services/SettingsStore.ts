import { SparkSettings, kDefaultSettings, normalizeSettings } from '../../shared/settings';

const kExtensionFolder = 'nhdmcdjcongmcnildlkmnkefkgcmadldmkhgplog';
const kSettingsVersionFolder = '1.0.0';

function settingsPath(): string {
  return `${overwolf.io.paths.localAppData}/Overwolf/Extensions/${kExtensionFolder}/${kSettingsVersionFolder}/alertSettings.json`;
}

export class SettingsStore {
  private current: SparkSettings = { ...kDefaultSettings };
  private saving = false;
  private pending: SparkSettings | null = null;

  public get settings(): SparkSettings {
    return this.current;
  }

  public load(): Promise<SparkSettings> {
    return new Promise(resolve => {
      overwolf.io.readFileContents(settingsPath(), overwolf.io.enums.eEncoding.UTF8, result => {
        if (result.success && result.content) {
          try {
            this.current = normalizeSettings(JSON.parse(result.content));
          } catch (error) {
            console.error('Invalid settings file, using defaults', error);
            this.current = { ...kDefaultSettings };
          }
        } else {
          this.current = { ...kDefaultSettings };
          this.persist(this.current);
        }
        resolve(this.current);
      });
    });
  }

  public update(raw: unknown): SparkSettings {
    this.current = normalizeSettings(raw);
    this.persist(this.current);
    return this.current;
  }

  private persist(settings: SparkSettings): void {
    if (this.saving) {
      this.pending = settings;
      return;
    }
    this.saving = true;
    overwolf.io.writeFileContents(settingsPath(), JSON.stringify(settings), overwolf.io.enums.eEncoding.UTF8, false, result => {
      this.saving = false;
      if (!result.success) {
        console.error('Could not save settings', result.error);
      }
      const next = this.pending;
      this.pending = null;
      if (next) {
        this.persist(next);
      }
    });
  }
}
