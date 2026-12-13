import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { kChangelog } from '../src/shared/changelog';
import { isMessageKey, kCatalogs } from '../src/shared/i18n';
import { kLanguages } from '../src/shared/i18n/languages';
import { en, MessageKey } from '../src/shared/i18n/locales/en';

const root = resolve(__dirname, '..');
const kAttributeKeys = /data-i18n(?:-label|-title|-placeholder|-name)?="([^"]+)"/g;

function filesUnder(dir: string, extension: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const full = join(dir, entry);
    return statSync(full).isDirectory() ? filesUnder(full, extension) : full.endsWith(extension) ? [full] : [];
  });
}

const markup = filesUnder(resolve(root, 'src/windows'), '.html').map(file => ({ file, html: readFileSync(file, 'utf8') }));
const scripts = filesUnder(resolve(root, 'src'), '.ts').map(file => ({ file, code: readFileSync(file, 'utf8') }));

describe('interface text coverage', () => {
  it('uses only message keys that exist', () => {
    const missing: string[] = [];
    for (const { file, html } of markup) {
      for (const match of html.matchAll(kAttributeKeys)) {
        if (!isMessageKey(match[1])) {
          missing.push(`${file.slice(root.length + 1)}: ${match[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('sets message keys from code that exist', () => {
    const missing: string[] = [];
    for (const { file, code } of scripts) {
      for (const match of code.matchAll(/dataset\.i18n(?:Label|Title|Placeholder|Name)?\s*=\s*'([^']+)'/g)) {
        if (!isMessageKey(match[1])) {
          missing.push(`${file.slice(root.length + 1)}: ${match[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('gives every interactive control without visible text a translated name', () => {
    const unnamed: string[] = [];
    for (const { file, html } of markup) {
      for (const match of html.matchAll(/<(button|input|select)\b[^>]*>/g)) {
        const tag = match[0];
        if (/type="(hidden|checkbox|range|number)"/.test(tag) && !/aria-label=/.test(tag)) {
          continue;
        }
        if (/aria-label="/.test(tag) && !/data-i18n-label="/.test(tag)) {
          unnamed.push(`${file.slice(root.length + 1)}: ${tag}`);
        }
      }
    }
    expect(unnamed).toEqual([]);
  });

  it('does not leave English text in a translation by mistake', () => {
    const kSameInEveryLanguage = new Set<string>(['help.legal']);
    const copied: string[] = [];
    for (const language of kLanguages.filter(code => code !== 'en')) {
      for (const key of Object.keys(en) as MessageKey[]) {
        const text = kCatalogs[language][key];
        if (text === en[key] && text.split(/\s+/).length >= 6 && !kSameInEveryLanguage.has(key)) {
          copied.push(`${language} ${key}`);
        }
      }
    }
    expect(copied).toEqual([]);
  });

  it('translates every changelog entry', () => {
    for (const release of kChangelog) {
      for (const change of release.changes) {
        for (const language of kLanguages) {
          expect(kCatalogs[language][change.text].trim(), `${language} ${change.text}`).not.toBe('');
        }
      }
    }
  });

  it('keeps every catalog free of keys English does not have', () => {
    for (const language of kLanguages) {
      expect(Object.keys(kCatalogs[language]).filter(key => !isMessageKey(key)), language).toEqual([]);
    }
  });
});
