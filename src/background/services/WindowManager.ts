import { bridge } from '../../shared/bridge';

export class WindowManager {
  public async isLeagueRunning(): Promise<boolean> {
    return (await bridge().processState()).gameRunning;
  }

  public async showForCurrentState(): Promise<boolean> {
    const running = await this.isLeagueRunning();
    this.show(running);
    return running;
  }

  public show(inGame: boolean): void {
    bridge().showWindows(inGame);
  }

  public toggleDesktop(): void {
    bridge().toggleDesktop();
  }
}
