import type { BrowserWindow } from 'electron';
import type { Bounds, Size } from '../shared/bridge';
import { kLeagueClassId, kWindowNames } from '../shared/constants';

type OverlayPackage = overwolf.packages.OverwolfPackageManager['overlay'];
type OverlayWindow = Awaited<ReturnType<OverlayPackage['createWindow']>>;
type GameWindow = NonNullable<ReturnType<OverlayPackage['getActiveGameInfo']>>['gameWindowInfo'];

const kInitialSize: Size = { width: 200, height: 48 };

export class OverlayService {
  private overlay: OverlayPackage | null = null;
  private injected = false;
  private wanted = false;
  private creating = false;
  private notices: OverlayWindow | null = null;

  constructor(
    private readonly preload: string,
    private readonly url: string,
    private readonly onWindow: (window: BrowserWindow | null) => void,
    private readonly onArea: (area: Size) => void,
  ) {}

  public attach(overlay: OverlayPackage): void {
    if (this.overlay === overlay) {
      return;
    }
    this.overlay = overlay;
    overlay.registerGames({ gamesIds: [kLeagueClassId] });
    overlay.on('game-launched', (event, gameInfo) => {
      if (gameInfo.processInfo?.isElevated) {
        console.error('League runs as administrator: run Spark as administrator to show the overlay');
      }
      event.inject();
    });
    overlay.on('game-injected', () => {
      this.injected = true;
      void this.sync();
    });
    overlay.on('game-injection-error', (_gameInfo, error) => {
      console.error(`Overlay injection failed: ${error}`);
    });
    overlay.on('game-exit', () => {
      this.injected = false;
      void this.sync();
    });
    overlay.on('game-window-changed', windowInfo => {
      const area = this.toArea(windowInfo);
      if (area) {
        this.onArea(area);
      }
    });
  }

  public detach(): void {
    this.closeNotices();
    this.overlay = null;
    this.injected = false;
  }

  public setNoticesWanted(wanted: boolean): void {
    this.wanted = wanted;
    void this.sync();
  }

  public area(): Size | null {
    return this.toArea(this.overlay?.getActiveGameInfo()?.gameWindowInfo);
  }

  public setNoticeBounds(bounds: Bounds): void {
    const window = this.notices?.window;
    if (!window || window.isDestroyed()) {
      return;
    }
    window.setBounds({
      x: Math.round(bounds.x),
      y: Math.round(bounds.y),
      width: Math.max(1, Math.round(bounds.width)),
      height: Math.max(1, Math.round(bounds.height)),
    });
  }

  private toArea(windowInfo: GameWindow | undefined): Size | null {
    if (!windowInfo?.size) {
      return null;
    }
    const scale = this.notices?.scaleFactor || 1;
    return { width: Math.round(windowInfo.size.width / scale), height: Math.round(windowInfo.size.height / scale) };
  }

  private async sync(): Promise<void> {
    if (this.wanted && this.injected && !this.notices && !this.creating && this.overlay) {
      await this.createNotices(this.overlay);
    } else if ((!this.wanted || !this.injected) && this.notices) {
      this.closeNotices();
    }
  }

  private async createNotices(overlay: OverlayPackage): Promise<void> {
    this.creating = true;
    try {
      const notices = await overlay.createWindow({
        name: kWindowNames.notices,
        ...kInitialSize,
        x: 0,
        y: 0,
        show: true,
        frame: false,
        transparent: true,
        resizable: false,
        skipTaskbar: true,
        dpiAware: true,
        passthrough: 'noPassThrough',
        zOrder: 'topMost',
        strictToGameWindow: true,
        webPreferences: {
          preload: this.preload,
          contextIsolation: true,
          sandbox: true,
          backgroundThrottling: false,
        },
      });
      this.notices = notices;
      notices.window.on('closed', () => {
        if (this.notices === notices) {
          this.notices = null;
          this.onWindow(null);
        }
      });
      this.onWindow(notices.window);
      await notices.window.loadURL(this.url);
    } catch (error) {
      console.error('Could not create the overlay window', error);
    } finally {
      this.creating = false;
    }
    void this.sync();
  }

  private closeNotices(): void {
    const window = this.notices?.window;
    this.notices = null;
    this.onWindow(null);
    if (window && !window.isDestroyed()) {
      window.close();
    }
  }
}
