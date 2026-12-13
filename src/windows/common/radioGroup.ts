const kSteps: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

function radiosIn(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[role="radio"]')).filter(radio => !radio.hidden);
}

export function syncRovingFocus(container: HTMLElement): void {
  const radios = radiosIn(container);
  const checked = radios.find(radio => radio.getAttribute('aria-checked') === 'true') ?? radios[0];
  for (const radio of radios) {
    radio.tabIndex = radio === checked ? 0 : -1;
  }
}

export function bindRadioGroup(container: HTMLElement): void {
  container.addEventListener('keydown', event => {
    const radios = radiosIn(container);
    const index = radios.indexOf(document.activeElement as HTMLElement);
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    let next: number;
    if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = radios.length - 1;
    } else if (event.key in kSteps) {
      next = (index + kSteps[event.key] + radios.length) % radios.length;
    } else {
      return;
    }
    event.preventDefault();
    radios[next].focus();
    radios[next].click();
  });
}

export function focusedRadioId(container: HTMLElement, attribute: string): string | null {
  const active = document.activeElement;
  return active instanceof HTMLElement && container.contains(active) ? active.getAttribute(attribute) : null;
}

export function restoreRadioFocus(container: HTMLElement, attribute: string, id: string | null): void {
  if (id !== null) {
    container.querySelector<HTMLElement>(`[${attribute}="${CSS.escape(id)}"]`)?.focus();
  }
}
