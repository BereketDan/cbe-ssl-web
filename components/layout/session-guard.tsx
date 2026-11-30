'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { signOut } from '@/lib/auth';
import { IDLE_MINUTES, IDLE_WARNING_SECONDS } from '@/lib/session-policy';

/* Signs you out after 15 minutes without a click, key or scroll, with a
   one-minute warning first (the Session Expired login screen follows).
   Signing out in one tab signs out the others. */
const IDLE_MS = IDLE_MINUTES * 60_000;
const WARN_MS = IDLE_MS - IDLE_WARNING_SECONDS * 1000;

export function SessionGuard() {
  const router = useRouter();
  const last = useRef(Date.now());
  const [left, setLeft] = useState<number | null>(null);
  const done = useRef(false);
  const retryAt = useRef(0);
  const [signOutError, setSignOutError] = useState(false);

  const end = useCallback(
    async (reason: 'expired' | 'signout') => {
      if (done.current) return;
      done.current = true;
      if (reason === 'expired' && !(await signOut()).ok) {
        retryAt.current = Date.now() + 10_000;
        setLeft(0);
        setSignOutError(true);
        done.current = false;
        return;
      }
      router.replace(reason === 'expired' ? '/login?reason=expired' : '/login');
      router.refresh();
    },
    [router],
  );

  useEffect(() => {
    const bump = () => {
      /* once the warning shows, only "Stay signed in" keeps you in */
      if (Date.now() - last.current < WARN_MS) last.current = Date.now();
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));

    const tick = window.setInterval(() => {
      const idle = Date.now() - last.current;
      if (idle >= IDLE_MS) {
        if (Date.now() >= retryAt.current) void end('expired');
      }
      else if (idle >= WARN_MS) setLeft(Math.ceil((IDLE_MS - idle) / 1000));
      else setLeft(null);
    }, 1000);

    const onStorage = (e: StorageEvent) => e.key === 'cbe.signout' && void end('signout');
    window.addEventListener('storage', onStorage);

    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(tick);
      window.removeEventListener('storage', onStorage);
    };
  }, [end]);

  return (
    <Dialog
      open={left !== null}
      dismissible={!signOutError}
      onClose={() => {
        if (signOutError) return;
        last.current = Date.now();
        setLeft(null);
      }}
      title="Are you still there?"
      description={signOutError ? 'The session timed out. Sign-out will retry when the server is reachable.' : `For your security you’ll be signed out in ${left ?? 0} second${left === 1 ? '' : 's'}. Anything you haven’t saved will be lost.`}
      footer={
        <>
          <Button variant="neutral-stroke" onClick={() => void end('expired')}>
            Sign out now
          </Button>
          <Button
            disabled={signOutError}
            onClick={() => {
              last.current = Date.now();
              setLeft(null);
            }}
          >
            Stay signed in
          </Button>
        </>
      }
    />
  );
}
