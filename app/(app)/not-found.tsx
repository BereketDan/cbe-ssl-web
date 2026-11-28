import Link from 'next/link';
import { RiCustomerService2Line, RiHome5Line } from '@remixicon/react';
import { StatusScreen } from '@/components/layout/status-screen';
import { buttonClass } from '@/components/ui/button';

/* A page inside the app that doesn't exist (e.g. /payroll/typo). Keeps the
   sidebar so you can carry on. */
export default function AppNotFound() {
  return (
    <StatusScreen
      code="404"
      title="We can’t find that page"
      description="It may have moved, or the link is mistyped. Use the sidebar, or go back to the dashboard."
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
  );
}
