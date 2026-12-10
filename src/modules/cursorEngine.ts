/**
 * Precision Cursor Interaction Engine:
 * - Surface scan-spotlight coordinates (--mx, --my) on .optical-surface
 * - Controlled magnetic attraction on primary CTA buttons (.magnetic)
 * - Subtle multi-plane parallax shift on the hero porcelain prism & clinic video
 * - Delicate depth tilt on staff cards
 */
export function initCursorEngine(): void {
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reducedMotion) return;

  // 1. Hero porcelain prism & asymmetric video gentle multi-plane parallax
  const hero = document.getElementById('top');
  const heroBg = document.querySelector<HTMLElement>('.hero-bg-image');
  const heroVideoLayer = document.getElementById('hero-video-layer');
  if (hero && (heroBg || heroVideoLayer)) {
    hero.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        const r = hero.getBoundingClientRect();
        const nx = (e.clientX - r.left) / r.width - 0.5;
        const ny = (e.clientY - r.top) / r.height - 0.5;
        if (heroBg) {
          heroBg.style.setProperty('--px', `${(-nx * 16).toFixed(2)}px`);
          heroBg.style.setProperty('--py', `${(-ny * 12).toFixed(2)}px`);
        }
        if (heroVideoLayer) {
          heroVideoLayer.style.setProperty('--vpx', `${(-nx * 9).toFixed(2)}px`);
          heroVideoLayer.style.setProperty('--vpy', `${(-ny * 7).toFixed(2)}px`);
        }
      },
      { passive: true },
    );
    hero.addEventListener(
      'pointerleave',
      () => {
        if (heroBg) {
          heroBg.style.setProperty('--px', '0px');
          heroBg.style.setProperty('--py', '0px');
        }
        if (heroVideoLayer) {
          heroVideoLayer.style.setProperty('--vpx', '0px');
          heroVideoLayer.style.setProperty('--vpy', '0px');
        }
      },
      { passive: true },
    );
  }

  // 3. Delegated optical surface spotlight (--mx, --my)
  document.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const surface = target?.closest<HTMLElement>('.optical-surface');
      if (surface) {
        const rect = surface.getBoundingClientRect();
        surface.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        surface.style.setProperty('--my', `${e.clientY - rect.top}px`);
      }

      const staffCard = target?.closest<HTMLElement>('.staff-card');
      if (staffCard) {
        const rect = staffCard.getBoundingClientRect();
        const rx = ((e.clientY - rect.top) / rect.height - 0.5) * -4.5;
        const ry = ((e.clientX - rect.left) / rect.width - 0.5) * 4.5;
        staffCard.style.transform = `perspective(700px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
      }
    },
    { passive: true },
  );

  document.addEventListener(
    'pointerout',
    (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const staffCard = target?.closest<HTMLElement>('.staff-card');
      if (staffCard && !staffCard.contains(e.relatedTarget as Node | null)) {
        staffCard.style.transform = '';
      }
    },
    { passive: true },
  );

  // 4. Controlled magnetic CTA buttons (subtle max ±6px pull)
  document.querySelectorAll<HTMLElement>('.magnetic').forEach((el) => {
    el.addEventListener(
      'pointermove',
      (e: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
        const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 8;
        el.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
      },
      { passive: true },
    );

    el.addEventListener(
      'pointerleave',
      () => {
        el.style.transform = '';
      },
      { passive: true },
    );
  });
}
