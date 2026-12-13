import { execFileSync } from 'node:child_process';

const base = process.argv[2] ?? 'origin/development';
const changed = execFileSync('git', ['diff', '--name-only', `${base}...HEAD`], { encoding: 'utf8' })
  .split('\n')
  .map(line => line.trim())
  .filter(Boolean);

const userFacing = [
  /^src\/windows\//,
  /^src\/shared\/(alerts|callouts|settings|hotkeys|userPresets|voices)\.ts$/,
  /^src\/shared\/i18n\//,
  /^src\/background\/match\//,
  /^public\//,
];

const touches = pattern => changed.some(file => pattern.test(file));
const reminders = [];

if (userFacing.some(touches)) {
  if (!touches(/^src\/shared\/changelog\.ts$/)) {
    reminders.push('User-facing files changed but src/shared/changelog.ts did not. Add a changelog entry and its text in every UI language, or ignore this if the change is invisible to players.');
  }
  if (!touches(/^README\.md$/) && !touches(/^website\//)) {
    reminders.push('User-facing files changed but neither README.md nor the website did. Check the README, the website pages, its screenshots and its audio samples for anything this change affects.');
  }
}

if (touches(/^public\/assets\/voice\//) && !touches(/^website\/src\/assets\/audio\//)) {
  reminders.push('Voice files changed. If any of them is a homepage sample, copy it to website/src/assets/audio as well.');
}

for (const text of reminders) {
  console.log(`::warning title=Project checklist::${text}`);
}

console.log(reminders.length ? `${reminders.length} reminder(s) for this pull request.` : 'No reminders for this pull request.');
