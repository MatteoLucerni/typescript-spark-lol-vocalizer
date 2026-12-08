import { AlertKey, kAlerts } from '../../shared/alerts';
import { kWindowNames } from '../../shared/constants';
import { sendMessage } from '../../shared/messages';

export class AlertDispatcher {
  private mutedValue = false;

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
    console.log(`Alert: ${alert}`);
    sendMessage(kWindowNames.inGame, 'play_audio', kAlerts[alert]);
  }
}
