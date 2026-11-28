'use client';

import { useState } from 'react';
import { RiEyeCloseLine, RiEyeLine } from '@remixicon/react';
import { StatStrip } from '@/components/overview/stat-strip';
import type { Profile } from '@/lib/data/employees';

/* Top Statistic on the profile Overview. Latest payroll is hidden behind
   asterisks until the eye is pressed, as drawn. */
export function ProfileStats({ profile }: { profile: Profile }) {
  const [shown, setShown] = useState(false);
  const { annualLeave, latestPayroll, duration, employee } = profile;
  const Eye = shown ? RiEyeLine : RiEyeCloseLine;

  return (
    <StatStrip
      className="mt-2"
      items={[
        {
          label: 'Annual Leave',
          value: annualLeave.total ? annualLeave.left : '—',
          caption: annualLeave.total ? `/${annualLeave.total} Day Available` : undefined,
        },
        {
          label: (
            <span className="flex items-center gap-1">
              Latest payroll
              <button
                type="button"
                aria-label={shown ? 'Hide latest payroll' : 'Show latest payroll'}
                aria-pressed={shown}
                onClick={() => setShown((s) => !s)}
                className="rounded text-text-soft-400 outline-none transition duration-200 ease-out hover:text-text-sub-600 focus-visible:ring-2 focus-visible:ring-primary-base/40"
              >
                <Eye className="h-4 w-[18px]" />
              </button>
            </span>
          ),
          value: shown ? latestPayroll.value : '*********',
          caption: latestPayroll.delta ? (
            <>
              <span className="text-state-success">{latestPayroll.delta}</span> {latestPayroll.month}
            </>
          ) : undefined,
        },
        {
          label: 'Duration',
          value: duration,
          caption: <span className="text-state-success">{employee.type}</span>,
        },
      ]}
    />
  );
}
