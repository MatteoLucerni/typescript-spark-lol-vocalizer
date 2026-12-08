import { bridge } from '../../shared/bridge';
import { SparkSettings, kDefaultSettings, normalizeSettings } from '../../shared/settings';

export class SettingsStore {
  private current: SparkSettings = { ...kDefaultSettings };

  public get settings(): SparkSettings {
    return this.current;
  }

  public async load(): Promise<SparkSettings> {
    const content = await bridge().readSettings();
    if (content) {
      try {
        this.current = normalizeSettings(JSON.parse(content));
      } catch (error) {
        console.error('Invalid settings file, using defaults', error);
        this.current = { ...kDefaultSettings };
      }
    } else {
      this.current = { ...kDefaultSettings };
    }
    this.persist(this.current);
    return this.current;
  }

  public update(raw: unknown): SparkSettings {
    this.current = normalizeSettings(raw);
    this.persist(this.current);
    return this.current;
  }

  private persist(settings: SparkSettings): void {
    void bridge().writeSettings(JSON.stringify(settings)).then(saved => {
      if (!saved) {
        console.error('Could not save settings');
      }
    });
  }
}
