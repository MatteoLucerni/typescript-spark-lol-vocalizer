import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import '../common/styles/base.css';
import './desktop.css';

import { kAlerts } from '../../shared/alerts';
import { kWindowNames } from '../../shared/constants';
import { AppWindow } from '../common/AppWindow';
import { SettingsForm } from '../common/SettingsForm';

class DesktopWindow extends AppWindow {
  private readonly form = new SettingsForm(kWindowNames.desktop);

  constructor() {
    super(kWindowNames.desktop);
  }

  public start(): void {
    this.form.init();
    document.getElementById('testAudioButton')?.addEventListener('click', () => {
      const audio = new Audio(`assets/${kAlerts.appReady.filename}`);
      audio.volume = (this.form.current?.volume ?? 100) / 100;
      audio.play();
    });
  }
}

new DesktopWindow().start();
