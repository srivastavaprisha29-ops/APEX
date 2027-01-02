// Move the existing controls, never duplicate them: their event handlers and state survive rotation.
export const MOBILE_QUERY = '(max-width: 800px), (max-width: 950px) and (pointer: coarse)';
export function viewerFovForAspect(aspect) {
  if (!(aspect > 0) || aspect >= 1.12) return 35;
  return 2 * Math.atan(Math.tan(35 * Math.PI / 360) * 1.12 / aspect) * 180 / Math.PI;
}
export function initMobileLayout({doc = document, win = window} = {}) {
  const q = selector => doc.querySelector(selector);
  const media = win.matchMedia(MOBILE_QUERY);
  const moves = [
    ['#assembly-controls', '#mobile-assembly-slot'],
    ['#viewer-extra-controls', '#mobile-view-options-content'],
    ['#auto', '#viewer-extra-controls'],
    ['.view-tag', '#mobile-stage-meta'],
    ['.view-bottom', '#mobile-stage-meta'],
    ['#concept-detail-controls', '#mobile-stage-meta'],
    ['#camera-settings', '#mobile-camera-slot'],
    ['.model-badge', '#mobile-camera-slot'],
  ].map(([source, destination]) => {
    const element = q(source), anchor = doc.createComment('desktop location: ' + source);
    element.before(anchor);
    return {element, anchor, destination: q(destination)};
  });
  const panels = [q('#machine-panel'), q('#inspector-panel')];
  const mobileOpen = [false, false];
  let previous;
  function apply() {
    const mobile = media.matches;
    if (mobile === previous) return;
    if (previous === true) panels.forEach((panel, i) => { mobileOpen[i] = panel.open; });
    for (const {element, anchor, destination} of moves) {
      if (mobile) destination.append(element);
      else anchor.after(element);
    }
    panels.forEach((panel, i) => { panel.open = mobile ? mobileOpen[i] : true; });
    previous = mobile;
    updateActiveTab(q('nav [aria-current="page"]')?.dataset.tab || 'explore');
  }
  function updateActiveTab(tab) {
    const nav = q('header nav');
    const buttons = [...nav.querySelectorAll('[data-tab]')];
    const active = buttons.find(b => b.dataset.tab === tab);
    for (const b of buttons) {
      if (b === active) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
    if (!active || !media.matches) return;
    const rect = active.getBoundingClientRect(), rail = nav.getBoundingClientRect();
    if (rect.left < rail.left + 8) nav.scrollLeft -= rail.left + 8 - rect.left;
    else if (rect.right > rail.right - 8) nav.scrollLeft += rect.right - rail.right + 8;
  }
  media.addEventListener('change', apply);
  apply();
  return {
    isMobile: () => media.matches,
    updateActiveTab,
    revealInspector(id, title) {
      q('#mobile-inspector-title').textContent = title;
      if (media.matches && id) q('#inspector-panel').open = true;
    },
    bringViewerIntoView() {
      if (media.matches) q('#viewport').scrollIntoView({block: 'start', behavior: 'instant'});
    }
  };
}
