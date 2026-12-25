import { useEffect, useState } from 'react';

/** Re-renders with the current time while active. Phones pause timers when locked, so it also catches up on return. */
export function useNow(isActive: boolean) {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!isActive) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [isActive]);

  return now;
}
