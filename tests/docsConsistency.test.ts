import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { kSiegeWaveTimes } from '../src/background/match/cannonWaves';
import { kBaronFirstSpawn } from '../src/background/match/objectives';
import { kAlerts } from '../src/shared/alerts';
import { kWindowNames } from '../src/shared/constants';
import { kDefaultHotkeys } from '../src/shared/hotkeys';
import { kDefaultSettings } from '../src/shared/settings';
import { kVoiceLanguages } from '../src/shared/voices';
import pkg from '../package.json';

const root = resolve(__dirname, '..');
const readme = readFileSync(resolve(root, 'README.md'), 'utf8');
const voicePhrases = JSON.parse(readFileSync(resolve(root, 'tools/voice/phrases.json'), 'utf8')) as {
  phrases: Record<string, Record<string, string>>;
};

interface WebsiteData {
  sampleKeys: string[];
  phrases: Record<string, Record<string, string>>;
  allCalloutsEn: { text: string }[];
  cannonWaveTimes: number[];
  objectives: { name: string; first: string }[];
  formatClock(seconds: number): string;
}

interface WebsiteConfig {
  languages: { code: string }[];
}

async function websiteModule<T>(path: string): Promise<T> {
  return await import(pathToFileURL(resolve(root, 'website/src', path)).href) as T;
}

function voiceCode(websiteCode: string): string {
  return kVoiceLanguages.find(language => language.id.toLowerCase() === websiteCode)?.id ?? websiteCode;
}

function readmeSection(heading: string): string {
  const start = readme.indexOf(heading);
  expect(start, heading).toBeGreaterThanOrEqual(0);
  const next = readme.indexOf('\n#', start + heading.length);
  return readme.slice(start, next === -1 ? undefined : next);
}

describe('website and app stay aligned', () => {
  it('plays the same voice samples as the app ships', async () => {
    const { sampleKeys } = await websiteModule<WebsiteData>('data.mjs');
    const { languages } = await websiteModule<WebsiteConfig>('config.mjs');
    for (const { code } of languages) {
      for (const key of sampleKeys) {
        const sample = resolve(root, 'website/src/assets/audio', code, `${key}.mp3`);
        const shipped = resolve(root, 'public/assets/voice', voiceCode(code), `${key}.mp3`);
        expect(existsSync(sample), sample).toBe(true);
        expect(readFileSync(sample).equals(readFileSync(shipped)), `${code}/${key}.mp3 differs from the app voice`).toBe(true);
      }
    }
  });

  it('keeps no stale audio samples on the website', async () => {
    const { sampleKeys } = await websiteModule<WebsiteData>('data.mjs');
    const { languages } = await websiteModule<WebsiteConfig>('config.mjs');
    for (const { code } of languages) {
      const files = readdirSync(resolve(root, 'website/src/assets/audio', code)).map(file => file.replace(/\.mp3$/, '')).sort();
      expect(files, code).toEqual([...sampleKeys].sort());
    }
  });

  it('offers the website in every voice language', async () => {
    const { languages } = await websiteModule<WebsiteConfig>('config.mjs');
    expect(languages.map(language => voiceCode(language.code)).sort()).toEqual(kVoiceLanguages.map(language => language.id).sort());
  });

  it('shows the sample phrases the voices actually say', async () => {
    const { phrases, sampleKeys } = await websiteModule<WebsiteData>('data.mjs');
    for (const [code, texts] of Object.entries(phrases)) {
      for (const key of sampleKeys) {
        expect(texts[key], `${code} ${key}`).toBe(voicePhrases.phrases[voiceCode(code)][key]);
      }
    }
  });

  it('lists only callouts the English voice says', async () => {
    const { allCalloutsEn } = await websiteModule<WebsiteData>('data.mjs');
    const spoken = new Set(Object.values(voicePhrases.phrases.en));
    for (const callout of allCalloutsEn) {
      expect(spoken.has(callout.text), callout.text).toBe(true);
    }
  });

  it('documents the cannon wave times the app uses', async () => {
    const { cannonWaveTimes } = await websiteModule<WebsiteData>('data.mjs');
    expect(cannonWaveTimes).toEqual(kSiegeWaveTimes.slice(0, cannonWaveTimes.length));
  });

  it('documents the Baron first spawn the app uses', async () => {
    const { objectives, formatClock } = await websiteModule<WebsiteData>('data.mjs');
    const baron = objectives.find(objective => objective.name.startsWith('Baron'));
    expect(baron?.first).toBe(formatClock(kBaronFirstSpawn));
  });

  it('keeps every website language complete', async () => {
    const en = (await websiteModule<{ default: unknown }>('locales/en.mjs')).default;
    const { languages } = await websiteModule<WebsiteConfig>('config.mjs');
    const shape = (value: unknown, path = ''): string[] => {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        return Object.entries(value).flatMap(([key, child]) => shape(child, `${path}.${key}`));
      }
      if (Array.isArray(value)) {
        return [`${path}[${value.length}]`];
      }
      return [path];
    };
    const empty = (value: unknown, path = ''): string[] => {
      if (typeof value === 'string') {
        return value.trim() === '' ? [path] : [];
      }
      if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, child]) => empty(child, `${path}.${key}`));
      }
      return [];
    };
    for (const { code } of languages) {
      const locale = (await websiteModule<{ default: unknown }>(`locales/${code}.mjs`)).default;
      expect(shape(locale).sort(), code).toEqual(shape(en).sort());
      expect(empty(locale), code).toEqual([]);
    }
  });
});

describe('README stays aligned with the app', () => {
  it('lists the default hotkeys the app uses', () => {
    const table = readmeSection('- **Hotkeys**');
    for (const binding of Object.values(kDefaultHotkeys)) {
      expect(table).toContain(`\`${binding}\``);
    }
  });

  it('names every voice language', () => {
    const names: Record<string, string> = { en: 'English', it: 'Italian', es: 'Spanish', fr: 'French', de: 'German', 'pt-BR': 'Brazilian Portuguese' };
    const sentence = readme.split('\n').find(line => line.startsWith('Voice callouts are available in')) ?? '';
    for (const language of kVoiceLanguages) {
      expect(names[language.id], language.id).toBeDefined();
      expect(sentence, language.id).toContain(names[language.id]);
    }
  });

  it('documents every npm script', () => {
    const table = readmeSection('| Script | What it does |');
    for (const script of Object.keys(pkg.scripts)) {
      const command = script === 'start' || script === 'test' ? `npm ${script}` : `npm run ${script}`;
      expect(table, script).toContain(`\`${command}\``);
    }
  });

  it('describes the defaults the app ships with', () => {
    expect(kDefaultSettings.autoAccept).toBe(false);
    expect(readme).toContain('configurable delay (off by default)');
    expect(kDefaultSettings.remindBaron).toBe(0);
    expect(readme).toContain('The Baron Nashor reminder is off by default');
  });

  it('keeps the window names the project structure describes', () => {
    for (const name of [kWindowNames.desktop, kWindowNames.notices, kWindowNames.background]) {
      expect(readmeSection('### Project structure')).toContain(name);
    }
  });

  it('has a voice file for every alert in English', () => {
    for (const key of Object.keys(kAlerts)) {
      expect(existsSync(resolve(root, 'public/assets/voice/en', `${key}.mp3`)), key).toBe(true);
    }
  });
});
