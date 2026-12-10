import { AlertKey, kAlerts, kCampSpawnAlerts, kCampSummaryMinimum, kMergedAlerts, mergedAlertFor, mergedParts } from '../../shared/alerts';
import { CalloutDetails, CalloutNotice, noticeFor } from '../../shared/callouts';
import type { MessageParams } from '../../shared/i18n';
import { kWindowNames } from '../../shared/constants';
import { sendMessage } from '../../shared/messages';
import type { SparkSettings } from '../../shared/settings';

export type NoticeSink = (alert: AlertKey, notice: CalloutNotice) => boolean;

export const kMergeWindowMs = 1500;

export class AlertDispatcher {
  private mutedValue = false;
  private readonly waiting = new Map<AlertKey, ReturnType<typeof setTimeout>>();

  constructor(
    private readonly getSettings: () => SparkSettings,
    private readonly getClock: () => number,
    private readonly keepNotice: NoticeSink = () => false,
  ) {}

  public get muted(): boolean {
    return this.mutedValue;
  }

  public toggleMute(): boolean {
    this.mutedValue = !this.mutedValue;
    this.send(this.mutedValue ? 'muted' : 'unmuted', true);
    return this.mutedValue;
  }

  public play(alerts: AlertKey[], details: CalloutDetails = {}): void {
    const waitingCamps = kCampSpawnAlerts.filter(alert => this.waiting.has(alert));
    const camps = [...new Set([...waitingCamps, ...alerts.filter(alert => kCampSpawnAlerts.includes(alert))])];
    if (camps.length >= kCampSummaryMinimum) {
      waitingCamps.forEach(alert => this.cancel(alert));
      this.summarize(camps);
      alerts = alerts.filter(alert => !kCampSpawnAlerts.includes(alert));
    }
    for (const alert of alerts) {
      const group = mergedAlertFor(alert);
      if (!group) {
        this.send(alert, false, details[alert]);
        continue;
      }
      const partner = group.parts.find(part => part !== alert);
      if (partner && this.waiting.has(partner)) {
        this.cancel(partner);
        this.send(group.merged, false);
      } else if (!this.waiting.has(alert)) {
        this.waiting.set(alert, setTimeout(() => {
          this.waiting.delete(alert);
          this.send(alert, false);
        }, kMergeWindowMs));
      }
    }
  }

  public reset(): void {
    for (const alert of [...this.waiting.keys()]) {
      this.cancel(alert);
    }
  }

  private cancel(alert: AlertKey): void {
    clearTimeout(this.waiting.get(alert));
    this.waiting.delete(alert);
  }

  private summarize(camps: AlertKey[]): void {
    if (this.mutedValue) {
      return;
    }
    const settings = this.getSettings();
    this.announce('campsSpawn', settings, true);
    const merged = kMergedAlerts.filter(entry => entry.parts.every(part => camps.includes(part)));
    const single = camps.filter(alert => !merged.some(entry => entry.parts.includes(alert)));
    for (const alert of [...merged.map(entry => entry.merged), ...single]) {
      const notice = this.announce(alert, settings, false);
      if (notice) {
        this.showNotice(alert, notice, settings);
      }
    }
  }

  private send(alert: AlertKey, force: boolean, params?: MessageParams): void {
    if (this.mutedValue && !force) {
      return;
    }
    const settings = this.getSettings();
    const notice = this.announce(alert, settings, true, params);
    if (notice) {
      this.showNotice(alert, notice, settings);
    }
  }

  private announce(alert: AlertKey, settings: SparkSettings, voice: boolean, params?: MessageParams): CalloutNotice | null {
    const notice = noticeFor(alert, settings, params);
    console.log(`Alert: ${alert}`);
    sendMessage(kWindowNames.desktop, 'callout', {
      key: alert,
      sound: kAlerts[alert],
      notice,
      voice: voice && (settings.voiceOutput || !settings.notices),
      clock: this.getClock(),
    });
    return notice;
  }

  private showNotice(alert: AlertKey, notice: CalloutNotice, settings: SparkSettings): void {
    const parts = mergedParts(alert);
    if (!parts) {
      if (!this.keepNotice(alert, notice)) {
        sendMessage(kWindowNames.notices, 'show_notice', notice);
      }
      return;
    }
    const shown = parts.flatMap(part => {
      const partNotice = noticeFor(part, settings);
      return partNotice && !this.keepNotice(part, partNotice) ? [partNotice] : [];
    });
    for (const item of shown.length === parts.length ? [notice] : shown) {
      sendMessage(kWindowNames.notices, 'show_notice', item);
    }
  }
}
