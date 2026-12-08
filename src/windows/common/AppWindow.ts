import { OWWindow } from '@overwolf/overwolf-api-ts';
import { kWindowNames, WindowName } from '../../shared/constants';

export class AppWindow {
  protected readonly window: OWWindow;
  private maximized = false;

  constructor(name: WindowName) {
    this.window = new OWWindow(name);
    const background = new OWWindow(kWindowNames.background);

    const header = document.getElementById('header');
    if (header) {
      this.window.dragMove(header);
    }

    document.getElementById('closeButton')?.addEventListener('click', () => background.close());
    document.getElementById('minimizeButton')?.addEventListener('click', () => this.window.minimize());
    document.getElementById('maximizeButton')?.addEventListener('click', () => {
      if (this.maximized) {
        this.window.restore();
      } else {
        this.window.maximize();
      }
      this.maximized = !this.maximized;
    });
  }
}
