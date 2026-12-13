import { screen } from 'electron';
import type { BrowserWindow } from 'electron';
import type { Bounds, OverlayArea, Size } from '../shared/bridge';
import { kLeagueClassId, kWindowNames } from '../shared/constants';

type OverlayPackage = overwolf.packages.OverwolfPackageManager['overlay'];
type OverlayWindow = Awaited<ReturnType<OverlayPackage['createWindow']>>;
type GameWindow = NonNullable<ReturnType<OverlayPackage['getActiveGameInfo']>>['gameWindowInfo'];

const kInitialSize: Size = { width: 200, height: 48 };
const kDragPollMs = 100;
const kDragSettleMs = 500;
const kDragIdleMs = 4000;

export class OverlayService {
  private overlay: OverlayPackage | null = null;
  private injected = false;
  private wanted = false;
  private creating = false;
  private notices: OverlayWindow | null = null;
  private dragTimer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly preload: string,
    private readonly url: string,
    private readonly onWindow: (window: BrowserWindow | null) => void,
    private readonly onArea: (area: OverlayArea) => void,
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

  public refreshArea(): void {
    const area = this.area();
    if (area && this.notices) {
      this.onArea(area);
    }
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

  public area(): OverlayArea | null {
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

  public releaseFocus(): void {
    const window = this.notices?.window;
    if (window && !window.isDestroyed() && window.isFocused()) {
      window.blur();
    }
  }

  public startNoticeDrag(onEnd: (bounds: Bounds) => void): void {
    const notices = this.notices;
    if (!notices || notices.window.isDestroyed()) {
      return;
    }
    clearInterval(this.dragTimer);
    notices.startDragging();
    const started = Date.now();
    let last = notices.window.getBounds();
    let lastChange = 0;
    this.dragTimer = setInterval(() => {
      if (notices.window.isDestroyed()) {
        clearInterval(this.dragTimer);
        return;
      }
      const bounds = notices.window.getBounds();
      const now = Date.now();
      if (bounds.x !== last.x || bounds.y !== last.y) {
        last = bounds;
        lastChange = now;
        return;
      }
      const settled = lastChange > 0 && now - lastChange >= kDragSettleMs;
      if (settled || (lastChange === 0 && now - started >= kDragIdleMs)) {
        clearInterval(this.dragTimer);
        this.releaseFocus();
        console.log(`Notice box moved to ${bounds.x},${bounds.y} in a ${JSON.stringify(this.area())} game area (scale ${notices.scaleFactor})`);
        onEnd(bounds);
      }
    }, kDragPollMs);
  }

  private toArea(windowInfo: GameWindow | undefined): OverlayArea | null {
    if (!windowInfo?.size) {
      return null;
    }
    const scale = windowInfo.screen?.scaleFactor || this.displayScaleFor(windowInfo) || 1;
    return { width: Math.round(windowInfo.size.width), height: Math.round(windowInfo.size.height), scale };
  }

  private displayScaleFor(windowInfo: GameWindow): number {
    try {
      const bounds = windowInfo.bounds;
      if (bounds && bounds.width > 0 && bounds.height > 0) {
        const dip = process.platform === 'win32' ? screen.screenToDipRect(null, bounds) : bounds;
        return screen.getDisplayMatching(dip).scaleFactor;
      }
    } catch (error) {
      console.error('Could not find the display of the game window', error);
    }
    return screen.getPrimaryDisplay().scaleFactor;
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
        dpiAware: false,
        passthrough: 'noPassThrough',
        ignoreKeyboardInput: true,
        zOrder: 'topMost',
        strictToGameWindow: true,
        webPreferences: {
          preload: this.preload,
          contextIsolation: true,
          nodeIntegration: false,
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
      const gameWindow = overlay.getActiveGameInfo()?.gameWindowInfo;
      console.log(`Notice box created: game window ${JSON.stringify(gameWindow?.size)} at ${JSON.stringify(gameWindow?.bounds)}, display scale ${gameWindow?.screen?.scaleFactor}, overlay scale ${notices.scaleFactor}`);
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
