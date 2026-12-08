import { OWGames, OWWindow } from '@overwolf/overwolf-api-ts';
import { kLeagueClassId, kWindowNames } from '../../shared/constants';

const kVisibleStates: readonly string[] = ['normal', 'maximized'];

export class WindowManager {
  private readonly desktop = new OWWindow(kWindowNames.desktop);
  private readonly notices = new OWWindow(kWindowNames.notices);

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
    this.desktop.restore();
    if (inGame) {
      this.notices.restore();
    } else {
      this.notices.close();
    }
  }

  public async toggleDesktop(): Promise<void> {
    const state = await this.desktop.getWindowState();
    if (kVisibleStates.includes(String(state.window_state_ex))) {
      await this.desktop.minimize();
    } else {
      await this.desktop.restore();
    }
  }
}
