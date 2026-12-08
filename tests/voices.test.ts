import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { kAlerts } from '../src/shared/alerts';
import { kDefaultSettings, normalizeSettings } from '../src/shared/settings';
import { isVoiceLanguage, kDefaultVoiceLanguage, kVoiceLanguages, voiceFilePaths, voiceKeyFor } from '../src/shared/voices';

const root = resolve(__dirname, '..');
const phrases = JSON.parse(readFileSync(resolve(root, 'tools/voice/phrases.json'), 'utf8')) as {
  voices: Record<string, unknown>;
  phrases: Record<string, Record<string, string>>;
};

describe('voice language setting', () => {
  it('defaults to English', () => {
    expect(kDefaultSettings.voiceLanguage).toBe('en');
    expect(normalizeSettings({}).voiceLanguage).toBe('en');
  });

  it('keeps a supported language and drops anything else', () => {
    expect(normalizeSettings({ voiceLanguage: 'it' }).voiceLanguage).toBe('it');
    expect(normalizeSettings({ voiceLanguage: 'ko' }).voiceLanguage).toBe('en');
    expect(normalizeSettings({ voiceLanguage: 3 }).voiceLanguage).toBe('en');
  });

  it('recognizes only offered languages', () => {
    expect(isVoiceLanguage('pt-BR')).toBe(true);
    expect(isVoiceLanguage('pt')).toBe(false);
    expect(isVoiceLanguage(undefined)).toBe(false);
  });
});

describe('voice file paths', () => {
  it('falls back to English for other languages', () => {
    expect(voiceFilePaths('it', 'gold')).toEqual(['assets/voice/it/gold.mp3', 'assets/voice/en/gold.mp3']);
  });

  it('finds the alert key of a sound', () => {
    expect(voiceKeyFor({ ...kAlerts.cannonWave })).toBe('cannonWave');
    expect(voiceKeyFor({ text: 'Unknown' })).toBeUndefined();
  });

  it('has no fallback for the default language', () => {
    expect(voiceFilePaths(kDefaultVoiceLanguage, 'gold')).toEqual(['assets/voice/en/gold.mp3']);
  });
});

describe('voice assets', () => {
  it('generates every offered language', () => {
    for (const { id } of kVoiceLanguages) {
      expect(phrases.voices).toHaveProperty(id);
    }
  });

  it('has a phrase and a recording for every alert in every offered language', () => {
    for (const { id } of kVoiceLanguages) {
      for (const key of Object.keys(kAlerts)) {
        expect(phrases.phrases[id]?.[key], `${id} ${key} phrase`).toBeTruthy();
        expect(existsSync(resolve(root, 'public/assets/voice', id, `${key}.mp3`)), `${id} ${key}`).toBe(true);
      }
    }
  });
});
