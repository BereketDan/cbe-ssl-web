'use client';

import { useEffect, useState } from 'react';

export function NetworkStatus() {
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <div role="status" className={offline ? 'border-b border-stroke-soft-200 bg-bg-weak-50 px-4 py-2 text-paragraph-sm text-text-strong-950' : 'sr-only'}>
      {offline ? 'You’re offline. Reconnect to submit changes or load new data.' : ''}
    </div>
  );
}
