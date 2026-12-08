import { OWGames, OWWindow } from '@overwolf/overwolf-api-ts';
import { kLeagueClassId, kWindowNames } from '../../shared/constants';

export class WindowManager {
  private readonly desktop = new OWWindow(kWindowNames.desktop);
  private readonly inGame = new OWWindow(kWindowNames.inGame);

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
    if (inGame) {
      this.desktop.close();
      this.inGame.restore();
    } else {
      this.inGame.close();
      this.desktop.restore();
    }
  }
}
