export interface SavedBinding {
  virtualKey: number;
  modifiers: { ctrl: boolean; alt: boolean; shift: boolean };
}

export type SavedBindings = Record<string, SavedBinding>;

export const kHotkeysOffStorageKey = 'spark.hotkeys.off';

export function bindingModifiers(binding: string): SavedBinding['modifiers'] {
  const parts = binding.split('+').map(part => part.trim().toLowerCase());
  return {
    ctrl: parts.includes('ctrl') || parts.includes('control'),
    alt: parts.includes('alt'),
    shift: parts.includes('shift'),
  };
}

function isSavedBinding(value: unknown): value is SavedBinding {
  const binding = value as SavedBinding | null;
  return Boolean(binding)
    && typeof binding?.virtualKey === 'number'
    && binding.virtualKey > 0
    && typeof binding.modifiers?.ctrl === 'boolean'
    && typeof binding.modifiers.alt === 'boolean'
    && typeof binding.modifiers.shift === 'boolean';
}

export function parseSavedBindings(raw: string | null): SavedBindings | null {
  if (raw === null) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    return Object.fromEntries(Object.entries(parsed).filter(([, value]) => isSavedBinding(value))) as SavedBindings;
  } catch {
    return {};
  }
}
