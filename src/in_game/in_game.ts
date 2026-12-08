// in_game/in_game.ts

import { AppWindow } from "../AppWindow";
import { kWindowNames } from "../consts";
import { SettingsForm } from "../utils/SettingsForm";
import type { ObjectiveTimers as TimersMessage } from "../background/controllers/GameEventHandlers";
import type { AlertSound as AudioMessage } from "../background/utils/speech";

import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap/dist/js/bootstrap.bundle.min.js';

function formatClock(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const rest = safe % 60;
  return `${minutes}:${rest < 10 ? '0' : ''}${rest}`;
}

class InGame extends AppWindow {
  private static _instance: InGame;
  private form: SettingsForm;
  private audioQueue: AudioMessage[] = [];
  private isPlaying = false;
  private audioVolume = 1;

  private constructor() {
    super(kWindowNames.inGame);

    this.form = new SettingsForm(settings => {
      this.audioVolume = settings.volume / 100;
    });
    this.form.init();

    document.getElementById('testAudioButton').addEventListener('click', () => {
      this.enqueueAudio({ filename: 'window-loaded.mp3', text: 'Spark ready' });
    });

    document.getElementById('testVoiceButton').addEventListener('click', () => {
      this.enqueueAudio({ text: 'Voidgrubs spawned' });
    });
  }

  public static instance() {
    if (!this._instance) {
      this._instance = new InGame();
    }

    return this._instance;
  }

  private enqueueAudio(message: AudioMessage) {
    this.audioQueue.push(message);
    if (!this.isPlaying) {
      this.playNextAudio();
    }
  }

  private playNextAudio() {
    const next = this.audioQueue.shift();
    if (!next) {
      this.isPlaying = false;
      return;
    }
    this.isPlaying = true;

    if (next.filename) {
      this.playFile(next);
    } else {
      this.speak(next.text);
    }
  }

  private playFile(message: AudioMessage) {
    const audio = new Audio(`assets/${message.filename}`);
    audio.volume = this.audioVolume;

    let finished = false;
    const fallback = (error: unknown) => {
      if (finished) {
        return;
      }
      finished = true;
      console.warn(`Audio ${message.filename} non disponibile, uso la sintesi vocale:`, error);
      this.speak(message.text);
    };

    audio.onended = () => {
      if (finished) {
        return;
      }
      finished = true;
      this.playNextAudio();
    };
    audio.onerror = fallback;
    audio.play().catch(fallback);
  }

  private speak(text: string) {
    if (!('speechSynthesis' in window)) {
      console.error(`Sintesi vocale non disponibile, avviso perso: ${text}`);
      this.playNextAudio();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.volume = this.audioVolume;
    utterance.onend = () => this.playNextAudio();
    utterance.onerror = (event) => {
      console.error(`Errore nella sintesi vocale per "${text}":`, event.error);
      this.playNextAudio();
    };
    window.speechSynthesis.speak(utterance);
  }

  private renderTimers(timers: TimersMessage) {
    const set = (id: string, value: string) => {
      const el = document.getElementById(id);
      if (el) {
        el.textContent = value;
      }
    };
    const countdown = (target: number | null, alive: boolean) => {
      if (alive) {
        return 'Alive';
      }
      if (target === null) {
        return '-';
      }
      const remaining = target - timers.clock;
      return remaining > 0 ? `${formatClock(target)} (in ${formatClock(remaining)})` : formatClock(target);
    };

    set('timerClock', formatClock(timers.clock));
    set('timerTeam', timers.team === 'ORDER' ? 'Blue side' : timers.team === 'CHAOS' ? 'Red side' : '-');
    set('timerDragonLabel', timers.nextDragonIsElder ? 'Elder Dragon' : 'Dragon');
    set('timerDragon', countdown(timers.nextDragon, timers.dragonAlive));
    set('timerBaron', countdown(timers.nextBaron, timers.baronAlive));
    set('timerCannon', countdown(timers.nextCannon, false));
    set('timerGold', timers.gold === null ? '-' : String(Math.floor(timers.gold)));
    set('timerMuted', timers.muted ? 'Muted' : 'On');
  }

  public run() {
    overwolf.windows.onMessageReceived.addListener((event) => {
      if (event.id === "play_audio") {
        const audioMessage = event.content as AudioMessage;
        if (audioMessage && (audioMessage.filename || audioMessage.text)) {
          this.enqueueAudio(audioMessage);
        }
      } else if (event.id === "timers_update") {
        this.renderTimers(event.content as TimersMessage);
      }
    });

    overwolf.windows.sendMessage('background', 'request_timers', {}, () => {});
  }
}

InGame.instance().run();
