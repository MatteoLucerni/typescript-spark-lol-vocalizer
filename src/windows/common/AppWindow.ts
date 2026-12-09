import { bridge } from '../../shared/bridge';
import type { WindowName } from '../../shared/constants';

export class AppWindow {
  constructor(protected readonly name: WindowName) {
    document.getElementById('closeButton')?.addEventListener('click', () => bridge().quit());
    document.getElementById('minimizeButton')?.addEventListener('click', () => bridge().minimizeWindow());
    document.getElementById('maximizeButton')?.addEventListener('click', () => bridge().toggleMaximizeWindow());
  }
}
