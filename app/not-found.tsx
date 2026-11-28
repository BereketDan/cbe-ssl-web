import Link from 'next/link';
import { RiCustomerService2Line, RiHome5Line } from '@remixicon/react';
import { StatusScreen } from '@/components/layout/status-screen';
import { buttonClass } from '@/components/ui/button';

/* Any address that doesn't exist. Outside the app frame, so it works
   whether or not you're signed in (Overview sends you to sign in if not). */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col bg-bg-white-0">
      <StatusScreen
        standalone
        code="404"
        title="We can’t find that page"
        description="The link may be old or mistyped, or the page may have moved. Check the address, or go back to the dashboard."
        actions={
          <>
            <Link href="/overview" className={buttonClass()}>
              <RiHome5Line />
              Go to Overview
            </Link>
            <Link href="/support" className={buttonClass({ variant: 'neutral-stroke' })}>
              <RiCustomerService2Line />
              Get help
            </Link>
          </>
        }
      />
    </main>
  );
}
