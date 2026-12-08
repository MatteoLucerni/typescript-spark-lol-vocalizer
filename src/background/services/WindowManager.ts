import { OWGames, OWWindow } from '@overwolf/overwolf-api-ts';
import { kLeagueClassId, kWindowNames } from '../../shared/constants';

export class WindowManager {
  private readonly desktop = new OWWindow(kWindowNames.desktop);
  private readonly inGame = new OWWindow(kWindowNames.inGame);
  private readonly notices = new OWWindow(kWindowNames.notices);
  private inMatch = false;
  private noticesEnabled = false;

  public async isLeagueRunning(): Promise<boolean> {
    const info = await OWGames.getRunningGameInfo();
    return Boolean(info?.isRunning && info.classId === kLeagueClassId);
  }

  public async showForCurrentState(): Promise<boolean> {
    const running = await this.isLeagueRunning();
    this.show(running);
    return running;
  }

  public show(inGame: boolean): void {
    this.inMatch = inGame;
    if (inGame) {
      this.desktop.close();
      this.inGame.restore();
    } else {
      this.inGame.close();
      this.desktop.restore();
    }
    this.syncNotices();
  }

  public setNoticesEnabled(enabled: boolean): void {
    this.noticesEnabled = enabled;
    this.syncNotices();
  }

  public async openNoticesForPlacement(): Promise<'open' | 'opening' | null> {
    if (!this.inMatch) {
      return null;
    }
    const state = await this.notices.getWindowState();
    const wasClosed = !state?.success || state.window_state === 'closed';
    await this.notices.restore();
    return wasClosed ? 'opening' : 'open';
  }

  private syncNotices(): void {
    if (this.inMatch && this.noticesEnabled) {
      this.notices.restore();
    } else {
      this.notices.close();
    }
  }
}
