import { bridge } from '../../shared/bridge';

export class AppWindow {
  constructor() {
    document.getElementById('closeButton')?.addEventListener('click', () => bridge().quit());
    document.getElementById('minimizeButton')?.addEventListener('click', () => bridge().minimizeWindow());
    document.getElementById('maximizeButton')?.addEventListener('click', () => bridge().toggleMaximizeWindow());
  }
}
