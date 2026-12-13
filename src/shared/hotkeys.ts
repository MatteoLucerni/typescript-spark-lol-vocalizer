import type { HotkeyKeys } from './bridge';
import { kHotkeys } from './constants';

export const kDefaultHotkeys: Readonly<Record<string, string>> = {
  [kHotkeys.showHide]: 'Ctrl+F',
  [kHotkeys.mute]: 'Ctrl+Shift+M',
  [kHotkeys.notices]: 'Ctrl+Shift+N',
  [kHotkeys.acknowledge]: 'Ctrl+Shift+A',
};

const kNamedKeys: Readonly<Record<string, string>> = {
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  Space: 'Space',
  Enter: 'Enter',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Semicolon: ';',
  Quote: '\'',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backslash: '\\',
  Backquote: '`',
};

export function acceleratorKey(code: string): string | null {
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) {
    return letter[1];
  }
  const digit = /^Digit(\d)$/.exec(code);
  if (digit) {
    return digit[1];
  }
  const numpad = /^Numpad(\d)$/.exec(code);
  if (numpad) {
    return `num${numpad[1]}`;
  }
  if (/^F([1-9]|1\d|2[0-4])$/.test(code)) {
    return code;
  }
  return kNamedKeys[code] ?? null;
}

export function joinBinding(modifiers: Omit<HotkeyKeys, 'code'>, key: string): string {
  const parts: string[] = [];
  if (modifiers.ctrl) {
    parts.push('Ctrl');
  }
  if (modifiers.alt) {
    parts.push('Alt');
  }
  if (modifiers.shift) {
    parts.push('Shift');
  }
  parts.push(key);
  return parts.join('+');
}

export function toAccelerator(keys: HotkeyKeys): string | null {
  const key = acceleratorKey(keys.code);
  if (!key || !(keys.ctrl || keys.alt || keys.shift)) {
    return null;
  }
  return joinBinding(keys, key);
}

export interface StoredHotkeys {
  enabled: boolean;
  bindings: Record<string, string | null>;
}

export function normalizeStoredHotkeys(raw: unknown): StoredHotkeys {
  const value = raw as Partial<StoredHotkeys> | null;
  const bindings: Record<string, string | null> = { ...kDefaultHotkeys };
  const stored = value && typeof value.bindings === 'object' && value.bindings !== null ? value.bindings : {};
  for (const name of Object.keys(kDefaultHotkeys)) {
    const binding = (stored as Record<string, unknown>)[name];
    if (binding === null || typeof binding === 'string') {
      bindings[name] = binding;
    }
  }
  return { enabled: value?.enabled === true, bindings };
}

export function parseAccelerator(accelerator: string): HotkeyKeys | null {
  const parts = accelerator.split('+');
  const key = parts.pop() ?? '';
  const modifiers = new Set(parts);
  if ([...modifiers].some(part => part !== 'Ctrl' && part !== 'Alt' && part !== 'Shift')) {
    return null;
  }
  let code: string | null = null;
  if (/^[A-Z]$/.test(key)) {
    code = `Key${key}`;
  } else if (/^\d$/.test(key)) {
    code = `Digit${key}`;
  } else if (/^num\d$/.test(key)) {
    code = `Numpad${key.slice(3)}`;
  } else if (/^F([1-9]|1\d|2[0-4])$/.test(key)) {
    code = key;
  } else {
    code = Object.entries(kNamedKeys).find(([, value]) => value === key)?.[0] ?? null;
  }
  if (!code) {
    return null;
  }
  const keys = { code, ctrl: modifiers.has('Ctrl'), alt: modifiers.has('Alt'), shift: modifiers.has('Shift') };
  return toAccelerator(keys) === accelerator ? keys : null;
}
