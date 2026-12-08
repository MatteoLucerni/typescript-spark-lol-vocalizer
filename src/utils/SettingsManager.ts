// utils/SettingsManager.ts

export interface SparkSettings {
  redBuff: boolean;
  blueBuff: boolean;
  enemyBuffs: boolean;
  scuttleBot: boolean;
  scuttleTop: boolean;
  dragon: boolean;
  voidgrubs: boolean;
  riftHerald: boolean;
  baron: boolean;
  cannonWave: boolean;
  cannonStopMinute: number;
  gold: boolean;
  goldThreshold: number;
  autoAccept: boolean;
  autoAcceptDelay: number;
  volume: number;
}

export const kDefaultSettings: SparkSettings = {
  redBuff: true,
  blueBuff: true,
  enemyBuffs: true,
  scuttleBot: true,
  scuttleTop: true,
  dragon: true,
  voidgrubs: true,
  riftHerald: true,
  baron: true,
  cannonWave: true,
  cannonStopMinute: 20,
  gold: false,
  goldThreshold: 2000,
  autoAccept: true,
  autoAcceptDelay: 5,
  volume: 100,
};

export const kSettingsChangedMessage = 'settings_changed';

class SettingsManager {
  private settingsFilePath: string;
  private isSaving: boolean = false;
  private pendingSettings: SparkSettings | null = null;
  private static _instance: SettingsManager;

  private constructor() {
    const EXTENSION_ID = "nhdmcdjcongmcnildlkmnkefkgcmadldmkhgplog";
    const VERSION = "1.0.0";
    this.settingsFilePath = `${overwolf.io.paths.localAppData}/Overwolf/Extensions/${EXTENSION_ID}/${VERSION}/alertSettings.json`;
  }

  public static instance(): SettingsManager {
    if (!this._instance) {
      this._instance = new SettingsManager();
    }
    return this._instance;
  }

  public static normalize(raw: any): SparkSettings {
    const settings: SparkSettings = { ...kDefaultSettings };
    if (!raw || typeof raw !== 'object') {
      return settings;
    }
    for (const key of Object.keys(kDefaultSettings) as (keyof SparkSettings)[]) {
      const fallback = kDefaultSettings[key];
      const value = raw[key];
      if (typeof fallback === 'boolean' && typeof value === 'boolean') {
        (settings as any)[key] = value;
      } else if (typeof fallback === 'number' && value !== undefined && value !== '' && !isNaN(Number(value))) {
        (settings as any)[key] = Number(value);
      }
    }
    return settings;
  }

  public loadSettings(callback: (settings: SparkSettings) => void) {
    overwolf.io.readFileContents(this.settingsFilePath, overwolf.io.enums.eEncoding.UTF8, (result) => {
      if (result.success && result.content) {
        try {
          callback(SettingsManager.normalize(JSON.parse(result.content)));
        } catch (error) {
          console.error('Errore nel parsing delle impostazioni:', error);
          callback({ ...kDefaultSettings });
        }
      } else {
        console.warn("File delle impostazioni non trovato. Utilizzo delle impostazioni predefinite.");
        callback({ ...kDefaultSettings });
        this.saveSettings({ ...kDefaultSettings });
      }
    });
  }

  public saveSettings(settings: SparkSettings) {
    if (this.isSaving) {
      this.pendingSettings = settings;
      return;
    }
    this.isSaving = true;

    overwolf.io.writeFileContents(this.settingsFilePath, JSON.stringify(settings), overwolf.io.enums.eEncoding.UTF8, false, (result) => {
      this.isSaving = false;
      if (result.success) {
        console.log('Impostazioni salvate correttamente.');
      } else {
        console.error('Errore nel salvare le impostazioni:', result.error);
      }

      if (this.pendingSettings) {
        const next = this.pendingSettings;
        this.pendingSettings = null;
        this.saveSettings(next);
      }
    });
  }
}

export { SettingsManager };
