export const kVoiceLanguages = [
  { id: 'en', label: 'English' },
  { id: 'it', label: 'Italiano' },
  { id: 'es', label: 'Español' },
  { id: 'fr', label: 'Français' },
  { id: 'de', label: 'Deutsch' },
  { id: 'pt-BR', label: 'Português (Brasil)' },
] as const;

export type VoiceLanguage = (typeof kVoiceLanguages)[number]['id'];

export const kDefaultVoiceLanguage: VoiceLanguage = 'en';

export function isVoiceLanguage(value: unknown): value is VoiceLanguage {
  return typeof value === 'string' && kVoiceLanguages.some(language => language.id === value);
}

export function voiceLanguageLabel(language: VoiceLanguage): string {
  return kVoiceLanguages.find(item => item.id === language)?.label ?? language;
}

export function voiceFilePaths(language: VoiceLanguage, filename: string): string[] {
  const primary = `assets/voice/${language}/${filename}`;
  return language === kDefaultVoiceLanguage ? [primary] : [primary, `assets/voice/${kDefaultVoiceLanguage}/${filename}`];
}
