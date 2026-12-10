import { bridge } from '../../shared/bridge';

const kTolerance = 0.02;

// Chromium is supposed to render at the scale of the display the window is on, but when the window
// is dragged between displays with different Windows scaling it can stay at the old one. This returns
// the CSS zoom that makes up the difference, or 1 when Chromium already matches the display.
export function contentZoom(displayScale: number, pixelRatio: number): number {
  if (!(displayScale > 0) || !(pixelRatio > 0)) {
    return 1;
  }
  const zoom = displayScale / pixelRatio;
  return Math.abs(zoom - 1) < kTolerance ? 1 : Math.round(zoom * 1000) / 1000;
}

export function startDisplayScaling(root: HTMLElement = document.documentElement): void {
  let displayScale = 0;
  let applied = 1;
  let query: MediaQueryList | null = null;

  const apply = (): void => {
    const pixelRatio = window.devicePixelRatio;
    const zoom = contentZoom(displayScale, pixelRatio);
    if (zoom !== applied) {
      console.log(`Display scale ${displayScale}, rendering at ${pixelRatio}: content zoom ${zoom}`);
      applied = zoom;
      root.style.zoom = zoom === 1 ? '' : String(zoom);
    }
    query?.removeEventListener('change', apply);
    query = window.matchMedia(`(resolution: ${pixelRatio}dppx)`);
    query.addEventListener('change', apply);
  };

  const update = (scale: number): void => {
    displayScale = scale;
    apply();
  };

  bridge().onDisplayScale(update);
  void bridge().displayScale().then(update);
}
