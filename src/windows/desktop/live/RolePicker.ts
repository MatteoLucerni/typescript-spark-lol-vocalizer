import { kWindowNames } from '../../../shared/constants';
import { MessageKey, t } from '../../../shared/i18n';
import { sendMessage } from '../../../shared/messages';
import type { TimersSnapshot } from '../../../shared/messages';
import { Role, isRole } from '../../../shared/roles';

export const kRoleLabels: Readonly<Record<Role, MessageKey>> = {
  TOP: 'role.top',
  JUNGLE: 'role.jungle',
  MIDDLE: 'role.middle',
  BOTTOM: 'role.bottom',
  UTILITY: 'role.utility',
};

export interface RoleState {
  detected: Role | null;
  override: Role | null;
}

export function effectiveRole(state: RoleState): Role | null {
  return state.override ?? state.detected;
}

export function overrideFor(choice: Role, detected: Role | null): Role | null {
  return choice === detected ? null : choice;
}

export function roleStatusText(state: RoleState): string {
  const detected = state.detected ? t(kRoleLabels[state.detected]) : null;
  if (state.override) {
    return detected ? t('ingame.roleManualDetected', { role: detected }) : t('ingame.roleManual');
  }
  return detected ? t('ingame.roleDetected', { role: detected }) : t('ingame.roleUnknown');
}

export class RolePicker {
  private state: RoleState = { detected: null, override: null };

  public start(): void {
    for (const input of this.inputs()) {
      input.addEventListener('change', () => {
        if (input.checked && isRole(input.value)) {
          this.send(overrideFor(input.value, this.state.detected));
        }
      });
    }
    document.getElementById('roleReset')?.addEventListener('click', () => {
      this.send(null);
      const inputs = this.inputs();
      (inputs.find(input => input.checked) ?? inputs[0])?.focus();
    });
  }

  public update(snapshot: TimersSnapshot): void {
    if (snapshot.detectedRole === this.state.detected && snapshot.roleOverride === this.state.override) {
      return;
    }
    this.state = { detected: snapshot.detectedRole, override: snapshot.roleOverride };
    this.render();
  }

  public render(): void {
    const active = effectiveRole(this.state);
    for (const input of this.inputs()) {
      input.checked = input.value === active;
      const option = input.closest<HTMLElement>('.role-option');
      if (option) {
        option.dataset.detected = String(input.value === this.state.detected);
      }
    }
    const status = document.getElementById('roleStatus');
    if (status) {
      status.textContent = roleStatusText(this.state);
    }
    const reset = document.getElementById('roleReset');
    if (reset) {
      reset.hidden = this.state.override === null;
    }
  }

  private send(role: Role | null): void {
    this.state = { ...this.state, override: role };
    this.render();
    sendMessage(kWindowNames.background, 'role_override', { from: kWindowNames.desktop, role });
  }

  private inputs(): HTMLInputElement[] {
    return Array.from(document.querySelectorAll<HTMLInputElement>('input[name="role"]'));
  }
}
