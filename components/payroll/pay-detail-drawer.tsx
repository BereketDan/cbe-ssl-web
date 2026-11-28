'use client';

import { usePayroll } from '@/components/payroll/payroll-shell';
import { Drawer } from '@/components/ui/drawer';
import { RowLink } from '@/components/ui/data-table';
import { fmt, RUN, type PayLine } from '@/lib/data/payroll';
import { cn } from '@/lib/cn';

/* Payroll / Compensation / Amina Musa Payroll Detail Drawer: earnings,
   deductions, the gross − deductions = net check and the employer
   contribution that is not taken from net. Lines with nothing this month
   show 0, as in the file. */
function Block({ title, rows, total, tone }: { title: string; rows: { label: string; amount: number }[]; total: number; tone?: 'minus' }) {
  return (
    <div className="px-5">
      <div className="flex h-9 items-center justify-between rounded-lg bg-bg-weak-50 px-3 text-label-sm text-text-sub-600">
        <span>{title}</span>
        <span>Amount</span>
      </div>
      <dl className="mt-1">
        {rows.map((r, i) => (
          <div
            key={r.label}
            className="flex h-9 animate-[rise_250ms_ease-out_both] items-center justify-between border-b border-stroke-soft-200 px-3 text-paragraph-sm last:border-b-0"
            style={{ animationDelay: `${i * 25}ms` }}
          >
            <dt className={r.amount ? 'text-text-strong-950' : 'text-text-soft-400'}>{r.label}</dt>
            <dd className={cn('tabular-nums', r.amount ? 'text-text-strong-950' : 'text-text-soft-400')}>
              {tone === 'minus' && r.amount ? '− ' : ''}
              {fmt(r.amount)}
            </dd>
          </div>
        ))}
        <div className="flex h-9 items-center justify-between px-3 text-label-sm text-text-strong-950">
          <dt>Total</dt>
          <dd className="tabular-nums">{fmt(total)}</dd>
        </div>
      </dl>
    </div>
  );
}

export function PayDetailDrawer({ line, onClose }: { line: PayLine | null; onClose: () => void }) {
  const { resolvePayment, locked } = usePayroll();
  const e = line?.employee;
  return (
    <Drawer
      open={!!line}
      onClose={onClose}
      title={`Payroll detail · ${RUN.period}`}
      subtitle={e ? `${e.name} - ${e.id} · ${e.department} · ${e.grade}` : ''}
      className="w-[440px]"
    >
      {line && e && (
        <div className="flex flex-col gap-4 pb-6">
          <Block title="Earnings" rows={line.earnings} total={line.gross} />
          <Block title="Deductions" rows={line.deductions} total={line.totalDeductions} tone="minus" />
          <div className="mx-5 rounded-xl bg-[#F7E8F4]/60 p-4 ring-1 ring-inset ring-primary-base/15">
            <p className="text-label-sm text-text-strong-950">Gross − deductions = net</p>
            <p className="mt-1 text-paragraph-sm tabular-nums text-text-sub-600">
              {fmt(line.gross)} − {fmt(line.totalDeductions)} = <span className="font-medium text-text-strong-950">{fmt(line.net)}</span>
            </p>
          </div>
          <div className="mx-5 flex items-center justify-between rounded-xl bg-bg-weak-50 p-4">
            <div>
              <p className="text-label-sm text-text-strong-950">Employer contribution</p>
              <p className="text-paragraph-xs text-text-sub-600">Not deducted from net</p>
            </div>
            <span className="text-label-sm tabular-nums text-text-strong-950">{fmt(line.employerNsif)}</span>
          </div>
          <div className="mx-5 flex items-center justify-between gap-3 rounded-xl p-4 ring-1 ring-inset ring-stroke-soft-200">
            <div className="min-w-0">
              <p className="text-label-sm text-text-strong-950">Payment details</p>
              <p className={cn('truncate text-paragraph-xs', e.bankAccount ? 'text-text-sub-600' : 'text-state-error')}>
                {e.bankAccount ? `CBE account ${e.bankAccount.replace(/^(\d{4})\d+(\d{4})$/, '$1 •••• $2')}` : 'Missing · blocks the run'}
              </p>
            </div>
            {!e.bankAccount && !locked && (
              <RowLink label={`Add payment details for ${e.name}`} onClick={() => resolvePayment(e.id, `0100${e.id.slice(3)}0001`)}>
                Use HR record
              </RowLink>
            )}
          </div>
        </div>
      )}
    </Drawer>
  );
}
