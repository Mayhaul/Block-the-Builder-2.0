import { useEffect } from 'react';
import { hoverSound, safePlay } from '../utils/sounds';

const INTERACTIVE = '.mc-btn, .inv-slot, .chest-wrapper, .firework-btn, .cmd-block';

export default function useHoverSound() {
  useEffect(() => {
    const handler = (e) => {
      if (e.target.closest && e.target.closest(INTERACTIVE)) {
        hoverSound.currentTime = 0;
        safePlay(hoverSound);
      }
    };
    document.addEventListener('mouseover', handler);
    return () => document.removeEventListener('mouseover', handler);
  }, []);
}
