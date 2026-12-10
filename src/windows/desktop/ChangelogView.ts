import { ChangeKind, compareVersions, isVersion, kChangelog, kChangelogSeenKey, shouldAnnounce, sortedChanges } from '../../shared/changelog';
import { MessageKey, t } from '../../shared/i18n';

const kKindLabels: Readonly<Record<ChangeKind, MessageKey>> = {
  new: 'changelog.kindNew',
  improved: 'changelog.kindImproved',
  fixed: 'changelog.kindFixed',
};

const kSvgNamespace = 'http://www.w3.org/2000/svg';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) {
    node.textContent = text;
  }
  return node;
}

function chevron(): SVGSVGElement {
  const svg = document.createElementNS(kSvgNamespace, 'svg');
  svg.setAttribute('class', 'release-chevron');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(kSvgNamespace, 'path');
  path.setAttribute('d', 'M6 9l6 6 6-6');
  svg.append(path);
  return svg;
}

export class ChangelogView {
  private readonly existingUser = localStorage.length > 0;
  private readonly expanded = new Map<string, boolean>();
  private appVersion = '';
  private unseen = false;

  constructor(private readonly openPage: () => void) {}

  public start(): void {
    document.querySelectorAll<HTMLElement>('[data-changelog-open]').forEach(button => {
      button.addEventListener('click', () => this.openPage());
    });
    document.querySelectorAll<HTMLElement>('[data-changelog-dismiss]').forEach(button => {
      button.addEventListener('click', () => {
        this.markSeen();
        document.getElementById('changelogNav')?.focus();
      });
    });
    this.render();
  }

  public setAppVersion(version: string): void {
    this.appVersion = version;
    const lastSeen = localStorage.getItem(kChangelogSeenKey);
    this.unseen = shouldAnnounce(lastSeen, version, this.existingUser);
    if (!this.unseen && isVersion(version) && (!isVersion(lastSeen) || compareVersions(version, lastSeen) > 0)) {
      localStorage.setItem(kChangelogSeenKey, version);
    }
    this.render();
  }

  public onShow(): void {
    if (this.unseen) {
      this.markSeen();
    }
  }

  public relocalize(): void {
    this.render();
  }

  private markSeen(): void {
    this.unseen = false;
    if (isVersion(this.appVersion)) {
      localStorage.setItem(kChangelogSeenKey, this.appVersion);
    }
    this.renderNotice();
  }

  private render(): void {
    this.renderList();
    this.renderNotice();
  }

  private renderNotice(): void {
    const banner = document.getElementById('updateBanner');
    if (banner) {
      banner.hidden = !this.unseen;
    }
    document.querySelectorAll<HTMLElement>('[data-changelog-version]').forEach(slot => {
      slot.textContent = this.appVersion;
    });
    document.querySelectorAll<HTMLElement>('[data-changelog-dot]').forEach(dot => {
      dot.hidden = !this.unseen;
    });
    const nav = document.getElementById('changelogNav');
    nav?.setAttribute('aria-label', t(this.unseen ? 'nav.whatsNewUnseen' : 'nav.whatsNew'));
  }

  private renderList(): void {
    const list = document.getElementById('changelogList');
    if (!list) {
      return;
    }
    list.querySelectorAll<HTMLDetailsElement>('details[data-version]').forEach(details => {
      this.expanded.set(details.dataset.version ?? '', details.open);
    });
    const latest = kChangelog[0]?.version;
    list.replaceChildren(...kChangelog.map(release => {
      const details = element('details', 'card release');
      details.dataset.version = release.version;
      details.open = this.expanded.get(release.version) ?? release.version === latest;
      const summary = element('summary', 'release-summary');
      summary.append(element('span', 'release-title', t('changelog.version', { version: release.version })));
      if (release.version === this.appVersion) {
        const chip = element('span', 'chip', t('changelog.installed'));
        chip.dataset.state = 'ok';
        summary.append(chip);
      }
      summary.append(chevron());
      const changes = element('ul', 'release-changes');
      for (const change of sortedChanges(release)) {
        const item = element('li', 'change');
        const kind = element('span', 'change-kind', t(kKindLabels[change.kind]));
        kind.dataset.kind = change.kind;
        item.append(kind, element('span', 'change-text', t(change.text)));
        changes.append(item);
      }
      details.append(summary, changes);
      return details;
    }));
  }
}
