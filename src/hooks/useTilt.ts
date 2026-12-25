import { useEffect } from 'react';

const MAX_DEGREES = 7;
const VARIABLES = ['--tilt-x', '--tilt-y', '--light-x', '--light-y', '--lit'];

/**
 * Leans every `.card` toward the pointer or finger and moves a light across it.
 * One listener serves the whole page. The styles that use these values are in index.css.
 */
export function useTilt(isEnabled: boolean) {
  useEffect(() => {
    if (!isEnabled) return;
    let card: HTMLElement | null = null;
    // Measured when the pointer arrives. A leaning card reports a different box, which would make it jitter.
    let box = new DOMRect();

    function release() {
      for (const name of VARIABLES) card?.style.removeProperty(name);
      card = null;
    }

    function onMove(event: PointerEvent) {
      const next = event.target instanceof Element ? event.target.closest<HTMLElement>('.card') : null;
      if (next !== card) {
        release();
        card = next;
        if (card) box = card.getBoundingClientRect();
      }
      if (!card) return;
      const x = (event.clientX - box.left) / box.width;
      const y = (event.clientY - box.top) / box.height;
      // Tall cards lean less, so that their far edges do not swing.
      const reach = Math.min(1, 220 / box.height);
      card.style.setProperty('--tilt-x', `${(0.5 - y) * 2 * MAX_DEGREES * reach}deg`);
      card.style.setProperty('--tilt-y', `${(x - 0.5) * 2 * MAX_DEGREES}deg`);
      card.style.setProperty('--light-x', `${x * 100}%`);
      card.style.setProperty('--light-y', `${y * 100}%`);
      card.style.setProperty('--lit', '1');
    }

    const onEnd = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') release();
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerdown', onMove, { passive: true });
    document.addEventListener('pointerup', onEnd);
    document.addEventListener('pointercancel', onEnd);
    document.addEventListener('scroll', release, { passive: true });
    document.documentElement.addEventListener('pointerleave', release);
    return () => {
      release();
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onMove);
      document.removeEventListener('pointerup', onEnd);
      document.removeEventListener('pointercancel', onEnd);
      document.removeEventListener('scroll', release);
      document.documentElement.removeEventListener('pointerleave', release);
    };
  }, [isEnabled]);
}
