import { currentLanguage, isMessageKey, MessageParams, t } from '../../shared/i18n';
import { LanguageController } from '../../shared/i18n/LanguageController';
import { isSettingKey, kNumericRanges } from '../../shared/settings';

const kAttributes: ReadonlyArray<[string, string]> = [
  ['i18nLabel', 'aria-label'],
  ['i18nTitle', 'title'],
  ['i18nPlaceholder', 'placeholder'],
];

function paramsOf(element: HTMLElement): MessageParams | undefined {
  const params: Record<string, string | number> = {};
  const nameKey = element.dataset.i18nName;
  if (nameKey && isMessageKey(nameKey)) {
    params.name = t(nameKey);
  }
  const rangeKey = element.dataset.i18nRange ?? '';
  const range = isSettingKey(rangeKey) ? kNumericRanges[rangeKey] : undefined;
  if (range) {
    params.min = range[0];
    params.max = range[1];
  }
  return Object.keys(params).length > 0 ? params : undefined;
}

function ownSlots(element: HTMLElement): Map<string, Element> {
  const slots = new Map<string, Element>();
  element.querySelectorAll<HTMLElement>('[data-i18n-slot]').forEach(slot => {
    if (slot.parentElement?.closest('[data-i18n]') === element) {
      slots.set(slot.dataset.i18nSlot ?? '', slot);
    }
  });
  return slots;
}

export function fillTemplate(element: HTMLElement, template: string): void {
  const slots = ownSlots(element);
  if (slots.size === 0) {
    element.textContent = template;
    return;
  }
  const nodes: Node[] = template.split(/(\{\w+\})/).filter(part => part !== '').map(part => {
    const slot = /^\{(\w+)\}$/.exec(part);
    return slot && slots.has(slot[1]) ? slots.get(slot[1]) as Element : document.createTextNode(part);
  });
  element.replaceChildren(...nodes);
}

export function applyTranslations(root: ParentNode = document): void {
  document.documentElement.lang = currentLanguage();
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach(element => {
    const key = element.dataset.i18n ?? '';
    if (!isMessageKey(key)) {
      return;
    }
    const params = paramsOf(element);
    if (element instanceof HTMLTitleElement) {
      if (document.title !== t(key, params)) {
        document.title = t(key, params);
      }
      return;
    }
    const slots = ownSlots(element);
    if (slots.size === 0) {
      element.textContent = t(key, params);
      return;
    }
    const keep: Record<string, string> = Object.fromEntries([...slots.keys()].map(name => [name, `{${name}}`]));
    fillTemplate(element, t(key, { ...keep, ...params }));
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-label], [data-i18n-title], [data-i18n-placeholder]').forEach(element => {
    const params = paramsOf(element);
    for (const [dataKey, attribute] of kAttributes) {
      const key = element.dataset[dataKey];
      if (key && isMessageKey(key)) {
        element.setAttribute(attribute, t(key, params));
      }
    }
  });
}

export function startI18n(onChange: (controller: LanguageController) => void = () => undefined): LanguageController {
  const controller = new LanguageController(() => {
    applyTranslations();
    onChange(controller);
  });
  controller.start();
  return controller;
}
