import type { TimersSnapshot } from '../../../shared/messages';
import { buildTimerRows, sideLabel, TimerId, TimerRow } from './timerRows';
import { formatNumber, t } from '../../../shared/i18n';
import { formatClock } from '../../../shared/time';

const kIcons: Record<TimerId, string> = {
  dragon: 'M3 18c5 0 7-4 9-11 2 7 4 11 9 11M8 21h8',
  baron: 'M5 18h14M6 18l-2-10 5 4 3-7 3 7 5-4-2 10',
  cannon: 'M4 15l11-6 2 4-11 6zM7 20a2 2 0 1 0 0-.01',
};

const kSvgNs = 'http://www.w3.org/2000/svg';
const kBannerDelayMs = 15000;
let unavailableSince: number | null = null;

function icon(path: string): SVGSVGElement {
  const svg = document.createElementNS(kSvgNs, 'svg');
  svg.setAttribute('width', '20');
  svg.setAttribute('height', '20');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const shape = document.createElementNS(kSvgNs, 'path');
  shape.setAttribute('d', path);
  svg.append(shape);
  return svg;
}

function span(className: string, text: string): HTMLSpanElement {
  const element = document.createElement('span');
  element.className = className;
  element.textContent = text;
  return element;
}

function rowKey(row: TimerRow): string {
  return `${row.id}|${row.state}`;
}

function renderRow(row: TimerRow): HTMLLIElement {
  const item = document.createElement('li');
  item.className = 'timer-row';
  item.dataset.state = row.state;
  item.dataset.key = rowKey(row);

  const iconBox = span('timer-icon', '');
  iconBox.append(icon(kIcons[row.id]));

  const text = span('timer-text', '');
  text.append(span('timer-label', row.label), span('caption', row.detail));

  item.append(iconBox, text);
  if (row.state === 'soon') {
    const badge = span('soon-badge', '');
    badge.append(icon('M12 3l10 18H2z'), span('soon-text', t('timer.soon')));
    item.append(badge);
  }
  item.append(span('timer-value', row.value));
  return item;
}

function setContent(element: Element | null, value: string): void {
  if (element && element.textContent !== value) {
    element.textContent = value;
  }
}

function setText(id: string, value: string): void {
  setContent(document.getElementById(id), value);
}

function setAttribute(element: Element | null, name: string, value: string): void {
  if (element && element.getAttribute(name) !== value) {
    element.setAttribute(name, value);
  }
}

function patchRow(item: Element, row: TimerRow): void {
  setContent(item.querySelector('.timer-label'), row.label);
  setContent(item.querySelector('.timer-text .caption'), row.detail);
  setContent(item.querySelector('.soon-text'), t('timer.soon'));
  setContent(item.querySelector('.timer-value'), row.value);
}

function renderRows(list: HTMLElement, rows: readonly TimerRow[]): void {
  const items = Array.from(list.children) as HTMLElement[];
  if (items.length !== rows.length) {
    list.replaceChildren(...rows.map(renderRow));
    return;
  }
  rows.forEach((row, index) => {
    if (items[index].dataset.key === rowKey(row)) {
      patchRow(items[index], row);
    } else {
      items[index].replaceWith(renderRow(row));
    }
  });
}

export function trackEvents(snapshot: TimersSnapshot, now = Date.now()): void {
  if (snapshot.eventsAvailable) {
    unavailableSince = null;
  } else if (unavailableSince === null) {
    unavailableSince = now;
  }
}

export function renderTimers(snapshot: TimersSnapshot): void {
  setText('gameClock', snapshot.synced ? formatClock(snapshot.clock) : '--:--');
  const syncNote = document.getElementById('syncNote');
  if (syncNote && syncNote.hidden !== snapshot.synced) {
    syncNote.hidden = snapshot.synced;
  }
  const timerList = document.getElementById('timerList');
  if (timerList) {
    renderRows(timerList, buildTimerRows(snapshot));
  }
  setText('goldValue', snapshot.gold === null ? '-' : formatNumber(Math.floor(snapshot.gold)));

  const side = sideLabel(snapshot.team);
  const sideChip = document.getElementById('sideChip');
  if (sideChip && sideChip.hidden !== (side === null)) {
    sideChip.hidden = side === null;
  }
  if (sideChip) {
    sideChip.classList.toggle('chip-enemy', snapshot.team === 'CHAOS');
    sideChip.classList.toggle('chip-ally', snapshot.team !== 'CHAOS');
  }
  setText('sideText', side ?? '');

  const eventsChip = document.getElementById('eventsChip');
  const syncing = snapshot.eventsAvailable && !snapshot.synced;
  const eventsState = syncing ? 'pending' : snapshot.eventsAvailable ? 'ok' : 'warning';
  if (eventsChip && eventsChip.dataset.state !== eventsState) {
    eventsChip.dataset.state = eventsState;
  }
  setText('eventsText', syncing ? t('ingame.syncing') : snapshot.eventsAvailable ? t('ingame.live') : t('ingame.noEvents'));
  const banner = document.getElementById('eventsBanner');
  trackEvents(snapshot);
  const bannerHidden = unavailableSince === null || Date.now() - unavailableSince < kBannerDelayMs;
  if (banner && banner.hidden !== bannerHidden) {
    banner.hidden = bannerHidden;
  }

  setAttribute(document.getElementById('muteButton'), 'aria-pressed', String(snapshot.muted));
  setText('muteText', snapshot.muted ? t('ingame.muted') : t('ingame.mute'));
  setAttribute(document.getElementById('muteIconPath'), 'd', snapshot.muted ? 'M17 9l5 6M22 9l-5 6' : 'M17 8a5 5 0 0 1 0 8');
}
