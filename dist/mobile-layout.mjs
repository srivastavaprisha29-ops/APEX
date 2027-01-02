// Shared responsive camera framing; the markup bootstrap handles control placement.
export const MOBILE_QUERY = '(max-width: 800px), (max-width: 950px) and (pointer: coarse)';
export function viewerFovForAspect(aspect) {
  if (!(aspect > 0) || aspect >= 1.12) return 35;
  return 2 * Math.atan(Math.tan(35 * Math.PI / 360) * 1.12 / aspect) * 180 / Math.PI;
}
// The inline, parser-time bootstrap in index.html owns the DOM and media listener.
// Importing this module must never rearrange the interface after first paint.
export function initMobileLayout({win = window} = {}) {
  if (!win.apexLayout) throw Error('Responsive layout bootstrap unavailable');
  return win.apexLayout;
}
