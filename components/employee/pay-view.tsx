'use client';

import { useState, type ReactNode } from 'react';
import { StatStrip } from '@/components/overview/stat-strip';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import type { Profile } from '@/lib/data/employees';
import { cn } from '@/lib/cn';

/* Employee / Fiker Besufikad Payroll: Compensation Menu Open and Published
   Monthly Summary. The 186px "select menu" on the left picks the view;
   Compensation is the published monthly summary (six columns), Pay slips
   is the shorter four-column list, Leave shows the balance. The file's
   Payroll | Leave segmented control does the same job and is left out. */
type View = 'Leave' | 'Compensation' | 'Pay slips';
type Period = Profile['payroll']['periods'][number];

const VIEWS: View[] = ['Leave', 'Compensation', 'Pay slips'];

function Ssp() {
  return <span className="text-primary-base">SSP</span>;
}

function Header({ cols, template }: { cols: string[]; template: string }) {
  return (
    <div role="row" className={cn('grid h-9 rounded-lg bg-bg-weak-50', template)}>
      {cols.map((c) => (
        <div key={c} role="columnheader" className="flex items-center px-3 py-2 text-paragraph-sm text-text-sub-600">
          {c}
        </div>
      ))}
    </div>
  );
}

function Cell({ children, strong = false }: { children: ReactNode; strong?: boolean }) {
  return (
    <div role="cell" className={cn('flex min-w-0 items-center py-3 pl-3 pr-5 text-paragraph-sm', strong ? 'text-text-strong-950' : 'text-text-sub-600')}>
      <span className="truncate">{children}</span>
    </div>
  );
}

export function PayView({ profile }: { profile: Profile }) {
  const [view, setView] = useState<View>('Compensation');
  const [slip, setSlip] = useState<Period | null>(null);
  const { payroll, annualLeave } = profile;
  const periods = payroll.periods;

  const viewLink = (p: Period) => (
    <div role="cell" className="flex items-center px-3">
      <button
        type="button"
        onClick={() => setSlip(p)}
        className="rounded text-label-sm text-primary-base outline-none transition duration-200 ease-out hover:text-primary-darker hover:underline focus-visible:ring-2 focus-visible:ring-primary-base/40"
      >
        View<span className="sr-only"> payslip for {p.period}</span>
      </button>
    </div>
  );

  return (
    <div className="mt-[30px] flex flex-col gap-[35px] md:flex-row">
      <nav aria-label="Pay and leave" className="w-full shrink-0 md:-ml-[5px] md:w-[186px]">
        <p className="px-2 py-1 text-subheading-xs uppercase text-text-soft-400">Select menu</p>
        <ul className="mt-2 flex flex-col gap-2">
          {VIEWS.map((v) => (
            <li key={v}>
              <button
                type="button"
                aria-current={view === v ? 'true' : undefined}
                onClick={() => setView(v)}
                className={cn(
                  'flex h-9 w-full items-center rounded-lg p-2 text-left text-label-sm outline-none transition duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40',
                  view === v ? 'bg-bg-weak-50 text-text-strong-950' : 'text-text-sub-600 hover:bg-bg-weak-50 hover:text-text-strong-950',
                )}
              >
                {v}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section aria-labelledby="pay-title" className="min-w-0 flex-1">
        <h2 id="pay-title" className="text-label-md text-text-strong-950">
          {view === 'Leave' ? 'Leave balance' : 'Monthly payroll'}
        </h2>
        <p className="mt-1 text-paragraph-sm text-text-sub-600">
          {view === 'Leave' ? 'Annual leave · Individual employee' : 'Published payroll · Individual employee'}
        </p>

        {view === 'Leave' && (
          <>
            <StatStrip
              className="mt-[18px]"
              items={
                annualLeave.total
                  ? [
                      { label: 'Available', value: annualLeave.left, caption: 'days' },
                      { label: 'Used', value: annualLeave.total - annualLeave.left, caption: 'days' },
                      { label: 'Entitlement', value: annualLeave.total, caption: 'days a year' },
                    ]
                  : [{ label: 'Available', value: '—' }]
              }
            />
            <p className="mt-6 text-paragraph-sm text-text-soft-400">Leave requests and history arrive with the Leave module.</p>
          </>
        )}

        {view !== 'Leave' && (
          <>
            <StatStrip
              className="mt-[18px]"
              items={[
                { label: 'Gross earnings', value: payroll.gross, caption: <Ssp />, note: view === 'Compensation' ? payroll.notes.gross : undefined },
                { label: 'Total deductions', value: payroll.deductions, caption: <Ssp />, note: view === 'Compensation' ? payroll.notes.deductions : undefined },
                { label: 'Net pay', value: payroll.net, caption: <Ssp />, note: view === 'Compensation' ? payroll.notes.net : undefined },
              ]}
            />

            <div className="mt-6 overflow-x-auto">
              {view === 'Compensation' ? (
                <div role="table" aria-label="Published payroll" className="min-w-[560px]">
                  <Header cols={['Pay period', 'Published', 'Gross', 'Deductions', 'Net pay', 'Payslip']} template="grid-cols-[156fr_168fr_130fr_138fr_138fr_106fr]" />
                  {periods.map((p) => (
                    <div key={p.period} role="row" className="grid h-[54px] grid-cols-[156fr_168fr_130fr_138fr_138fr_106fr] border-b border-stroke-soft-200 last:border-b-0">
                      <Cell strong>{p.period}</Cell>
                      <Cell>{p.published}</Cell>
                      <Cell>{p.gross}</Cell>
                      <Cell>{p.deductions}</Cell>
                      <Cell strong>{p.net}</Cell>
                      {viewLink(p)}
                    </div>
                  ))}
                </div>
              ) : (
                <div role="table" aria-label="Pay slips" className="min-w-[480px]">
                  <Header cols={['Pay period', 'Published', 'Net pay', 'Payslip']} template="grid-cols-[188fr_165fr_165fr_121fr]" />
                  {periods.map((p) => (
                    <div key={p.period} role="row" className="grid h-[52px] grid-cols-[188fr_165fr_165fr_121fr] border-b border-stroke-soft-200 last:border-b-0">
                      <Cell strong>{p.period}</Cell>
                      <Cell>{p.published}</Cell>
                      <Cell>{p.net}</Cell>
                      {viewLink(p)}
                    </div>
                  ))}
                </div>
              )}
              {periods.length === 0 && <p className="py-8 text-center text-paragraph-sm text-text-soft-400">No published payroll yet.</p>}
            </div>
          </>
        )}
      </section>

      <Dialog
        open={slip !== null}
        onClose={() => setSlip(null)}
        title={slip ? `Payslip · ${slip.period}` : ''}
        description={slip ? `${profile.employee.name} · ${profile.employee.id} · Published ${slip.published}` : undefined}
        footer={
          <>
            <Button variant="neutral-stroke" onClick={() => window.print()}>
              Print
            </Button>
            <Button onClick={() => setSlip(null)}>Done</Button>
          </>
        }
      >
        {slip && (
          <dl className="divide-y divide-stroke-soft-200 text-paragraph-sm">
            {[
              ['Gross earnings', slip.gross],
              ['Total deductions', slip.deductions],
              ['Net pay', slip.net],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between py-2.5">
                <dt className="text-text-sub-600">{k}</dt>
                <dd className="text-label-sm text-text-strong-950">
                  {v} <Ssp />
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Dialog>
    </div>
  );
}
