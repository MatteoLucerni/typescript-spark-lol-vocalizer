import { AlertKey, kAlerts, mergedAlertFor, mergedParts } from '../../shared/alerts';
import { CalloutNotice, noticeFor } from '../../shared/callouts';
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

  public play(alerts: AlertKey[]): void {
    for (const alert of alerts) {
      const group = mergedAlertFor(alert);
      if (!group) {
        this.send(alert, false);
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

  private send(alert: AlertKey, force: boolean): void {
    if (this.mutedValue && !force) {
      return;
    }
    const settings = this.getSettings();
    const notice = noticeFor(alert, settings);
    console.log(`Alert: ${alert}`);
    sendMessage(kWindowNames.desktop, 'callout', {
      key: alert,
      sound: kAlerts[alert],
      notice,
      voice: settings.voiceOutput || !settings.notices,
      clock: this.getClock(),
    });
    if (notice) {
      this.showNotice(alert, notice, settings);
    }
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
