import { bridge } from '../../shared/bridge';

type ShownListener = (shown: boolean) => void;

let shown = true;
let started = false;
const listeners: ShownListener[] = [];

function start(): void {
  if (started) {
    return;
  }
  started = true;
  bridge().onWindowShown(value => {
    if (value === shown) {
      return;
    }
    shown = value;
    listeners.forEach(listener => listener(value));
  });
}

export function isWindowShown(): boolean {
  return shown;
}

export function onWindowShown(listener: ShownListener): void {
  start();
  listeners.push(listener);
}
