import { AlertKey, kAlerts } from '../../shared/alerts';
import { CalloutNotice, noticeFor } from '../../shared/callouts';
import { kWindowNames } from '../../shared/constants';
import { sendMessage } from '../../shared/messages';
import type { SparkSettings } from '../../shared/settings';

export type NoticeSink = (alert: AlertKey, notice: CalloutNotice) => boolean;

export class AlertDispatcher {
  private mutedValue = false;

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
      this.send(alert, false);
    }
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
    if (notice && !this.keepNotice(alert, notice)) {
      sendMessage(kWindowNames.notices, 'show_notice', notice);
    }
  }
}
