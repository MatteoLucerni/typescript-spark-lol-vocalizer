// desktop/desktop.ts

import { AppWindow } from "../AppWindow";
import { kWindowNames } from "../consts";
import { SettingsForm } from "../utils/SettingsForm";

import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

// La finestra desktop viene visualizzata quando il gioco non è in esecuzione.
// Qui, gestiamo gli switch per modificare le impostazioni.
class Desktop extends AppWindow {
  private form: SettingsForm;

  constructor() {
    super(kWindowNames.desktop);

    this.form = new SettingsForm();
    this.form.init();

    document.getElementById('testAudioButton').addEventListener('click', () => {
      const audio = new Audio('assets/window-loaded.mp3');
      audio.volume = (this.form.current?.volume ?? 100) / 100;
      audio.play();
    });
  }
}

new Desktop();
