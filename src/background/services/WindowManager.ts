import { bridge } from '../../shared/bridge';

export class WindowManager {
  public async showForCurrentState(): Promise<boolean> {
    const running = (await bridge().processState()).gameRunning;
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
