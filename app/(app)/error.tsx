'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { RiCustomerService2Line, RiRefreshLine } from '@remixicon/react';
import { StatusScreen } from '@/components/layout/status-screen';
import { Button, buttonClass } from '@/components/ui/button';

/* A screen inside the app crashed. The sidebar stays, so only this page
   is replaced. Only the reference is shown, never the technical message,
   which could reveal how the system works. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('ERP page failed', { reference: error.digest });
  }, [error]);

  return (
    <StatusScreen
      code="Oops"
      title="This page didn’t load"
      description="Something went wrong on our side. Your other work is safe. Try again, or raise a support request if it keeps happening."
      actions={
        <>
          <Button onClick={reset}>
            <RiRefreshLine />
            Try again
          </Button>
          <Link href="/support/requests" className={buttonClass({ variant: 'neutral-stroke' })}>
            <RiCustomerService2Line />
            Contact support
          </Link>
        </>
      }
      detail={error.digest ? <>Reference: <span className="font-mono">{error.digest}</span></> : null}
    />
  );
}
