'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { RiAddLine, RiLockLine } from '@remixicon/react';
import { PayDetailDrawer } from '@/components/payroll/pay-detail-drawer';
import { PaySection, usePayroll } from '@/components/payroll/payroll-shell';
import { Button } from '@/components/ui/button';
import { DataTable, RowLink, type Column } from '@/components/ui/data-table';
import { Dialog } from '@/components/ui/dialog';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { FieldSelect } from '@/components/ui/field-select';
import { Input } from '@/components/ui/input';
import { SearchField } from '@/components/ui/search-field';
import { Select } from '@/components/ui/select';
import { StatusBadge } from '@/components/ui/status-badge';
import { fmt, INPUT_SOURCES, OVERTIME_RATE, RUN, type InputSource, type PayEmployee, type PayInput, type PayLine } from '@/lib/data/payroll';

/* Payroll / Inputs: Compensation (with Current Employee Compensation and
   the detail drawer), Overtime, Recurring Deductions, Arrears, Unpaid Leave
   and Settlements share one layout: search, Status, an Add button and the
   actions table. Review approves or rejects a pending input; unpaid leave
   is imported. Approved inputs change the run straight away. */
const STATUSES = ['All statuses', 'Pending', 'Approved', 'Rejected', 'Awaiting import', 'Imported'];
const label = (e: PayEmployee) => `${e.name} · ${e.id}`;

function AddInputDrawer({ source, open, onClose }: { source: InputSource; open: boolean; onClose: () => void }) {
  const { employees, addInput } = usePayroll();
  const meta = INPUT_SOURCES.find((s) => s.source === source)!;
  const [who, setWho] = useState('');
  const [item, setItem] = useState(meta.items[0]);
  const [qty, setQty] = useState('');
  const [amount, setAmount] = useState('');
  const [effective, setEffective] = useState(RUN.period);
  const [end, setEnd] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const employee = employees.find((e) => label(e) === who || e.id.toLowerCase() === who.trim().toLowerCase());
  const daily = employee ? Math.round(employee.basic / 22 / 100) * 100 : 0;
  const computed = source === 'overtime' ? Number(qty) * OVERTIME_RATE : source === 'unpaid' ? Number(qty) * daily : Number(amount.replace(/,/g, ''));

  function reset() {
    setWho('');
    setItem(meta.items[0]);
    setQty('');
    setAmount('');
    setEffective(RUN.period);
    setEnd('');
    setErrors({});
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!employee) next.who = 'Pick an employee from the list.';
    if (source === 'overtime' || source === 'unpaid') {
      const n = Number(qty);
      if (!qty || !Number.isFinite(n) || n <= 0) next.qty = source === 'overtime' ? 'Enter the hours worked.' : 'Enter the unpaid days.';
      else if (source === 'overtime' && n > 60) next.qty = 'More than 60 hours in a month needs HR approval first.';
      else if (source === 'unpaid' && n > 22) next.qty = 'A month has at most 22 working days.';
    } else if (!computed || computed <= 0) next.amount = 'Enter an amount above 0.';
    if (!effective) next.effective = 'Pick the month it starts.';
    if (end && end < effective) next.end = 'The end month is before the start.';
    setErrors(next);
    if (Object.keys(next).length || !employee) return;
    const itemText =
      source === 'overtime' ? `${item} (${qty}h × ${fmt(OVERTIME_RATE)})` : source === 'unpaid' ? `Unpaid leave (${qty} day${qty === '1' ? '' : 's'})` : item;
    addInput({ source, employeeId: employee.id, item: itemText, effective, end: end || undefined, amount: computed });
    reset();
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title={`${meta.add} · ${meta.label}`}
      subtitle={`Goes to review before it counts in ${RUN.id}.`}
      footer={
        <>
          <Button variant="neutral-stroke" onClick={() => { reset(); onClose(); }}>
            Cancel
          </Button>
          <Button type="submit" form="add-input">
            Save input
          </Button>
        </>
      }
    >
      <form id="add-input" onSubmit={submit} noValidate className="flex flex-col gap-3 p-5">
        <Input label="Employee" required list="pay-people" value={who} onChange={(e) => setWho(e.target.value)} placeholder="Type a name or SS- number" invalid={!!errors.who} hint={errors.who} autoFocus />
        <datalist id="pay-people">
          {employees.map((e) => (
            <option key={e.id} value={label(e)} />
          ))}
        </datalist>
        {meta.items.length > 1 && <FieldSelect label="Item" placeholder="Choose an item" options={meta.items} value={item} onChange={(e) => setItem(e.target.value)} />}
        {source === 'overtime' || source === 'unpaid' ? (
          <Input
            label={source === 'overtime' ? 'Hours' : 'Days'}
            required
            type="number"
            min={0}
            step={source === 'overtime' ? 0.5 : 1}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            invalid={!!errors.qty}
            hint={errors.qty ?? (source === 'overtime' ? `× ${fmt(OVERTIME_RATE)} an hour` : employee ? `× ${fmt(daily)} a day (basic ÷ 22)` : 'Pick the employee to see the daily rate')}
          />
        ) : (
          <Input label="Amount · SSP" required inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ''))} placeholder="0" invalid={!!errors.amount} hint={errors.amount} />
        )}
        <div className="grid grid-cols-2 gap-3">
          <Input label="Effective" type="month" value={effective} onChange={(e) => setEffective(e.target.value)} invalid={!!errors.effective} hint={errors.effective} />
          <Input label="End (optional)" type="month" value={end} onChange={(e) => setEnd(e.target.value)} invalid={!!errors.end} hint={errors.end} />
        </div>
      </form>
      <DrawerSection label="Effect on this run" />
      <div className="flex items-center justify-between p-5 text-paragraph-sm">
        <span className="text-text-sub-600">{source === 'recurring' || source === 'unpaid' ? 'Reduces net pay by' : 'Adds to gross pay'}</span>
        <span key={computed} className="animate-[rise_200ms_ease-out_both] text-label-md tabular-nums text-text-strong-950">
          SSP {fmt(Number.isFinite(computed) ? computed : 0)}
        </span>
      </div>
    </Drawer>
  );
}

export function InputsView({ source }: { source: InputSource }) {
  const { inputs, employees, lines, locked, status, setInputStatus } = usePayroll();
  const meta = INPUT_SOURCES.find((s) => s.source === source)!;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(STATUSES[0]);
  const [adding, setAdding] = useState(false);
  const [reviewing, setReviewing] = useState<PayInput | null>(null);
  const [inspect, setInspect] = useState<PayLine | null>(null);

  const name = (id: string) => employees.find((e) => e.id === id)?.name ?? id;
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return inputs.filter(
      (i) => i.source === source && (filter === STATUSES[0] || i.status === filter) && (!q || `${i.ref} ${i.employeeId} ${name(i.employeeId)} ${i.item}`.toLowerCase().includes(q)),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inputs, source, filter, query, employees]);

  const comp = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((l) => !q || `${l.employee.id} ${l.employee.name}`.toLowerCase().includes(q));
  }, [lines, query]);

  const columns: Column<PayInput>[] = [
    { key: 'r', header: 'Reference', width: 110, sort: (i) => i.ref, render: (i) => <span className="text-label-sm text-text-strong-950">{i.ref}</span> },
    { key: 'e', header: 'Employee', width: 150, sort: (i) => name(i.employeeId), render: (i) => <span className="truncate">{name(i.employeeId)}</span> },
    { key: 'i', header: 'Item', width: 210, sort: (i) => i.item, render: (i) => <span className="truncate" title={i.item}>{i.item}</span> },
    { key: 'd', header: 'Effective / end', width: 140, sort: (i) => i.effective, render: (i) => (i.end ? `${i.effective} → ${i.end}` : i.effective) },
    { key: 'a', header: 'Amount · SSP', width: 120, sort: (i) => i.amount, render: (i) => <span className="tabular-nums">{fmt(i.amount)}</span> },
    { key: 's', header: 'Status', width: 140, sort: (i) => i.status, render: (i) => <StatusBadge status={i.status} /> },
    {
      key: 'x',
      header: '',
      width: 80,
      align: 'end',
      render: (i) =>
        locked && (i.status === 'Pending' || i.status === 'Awaiting import') ? (
          <span className="text-text-soft-400">Locked</span>
        ) : i.status === 'Pending' ? (
          <RowLink label={`Review ${i.ref}`} onClick={() => setReviewing(i)}>Review</RowLink>
        ) : i.status === 'Awaiting import' ? (
          <RowLink label={`Import ${i.ref}`} onClick={() => setInputStatus(i.ref, 'Imported')}>Import</RowLink>
        ) : null,
    },
  ];

  const compColumns: Column<PayLine>[] = [
    { key: 'e', header: 'Employee', width: 160, sort: (l) => l.employee.name, render: (l) => <span className="truncate text-label-sm text-text-strong-950">{l.employee.name}</span> },
    { key: 'g', header: 'Grade', width: 80, sort: (l) => l.employee.grade, render: (l) => l.employee.grade },
    { key: 'b', header: 'Basic', width: 100, sort: (l) => l.employee.basic, render: (l) => <span className="tabular-nums">{fmt(l.employee.basic)}</span> },
    { key: 'h', header: 'Housing', width: 100, sort: (l) => l.employee.housing, render: (l) => <span className="tabular-nums">{fmt(l.employee.housing)}</span> },
    { key: 't', header: 'Transport', width: 100, sort: (l) => l.employee.transport, render: (l) => <span className="tabular-nums">{fmt(l.employee.transport)}</span> },
    { key: 'hd', header: 'Hardship', width: 100, sort: (l) => l.employee.hardship, render: (l) => <span className="tabular-nums">{fmt(l.employee.hardship)}</span> },
    { key: 'rs', header: 'Responsibility', width: 120, sort: (l) => l.employee.responsibility, render: (l) => <span className="tabular-nums">{fmt(l.employee.responsibility)}</span> },
    { key: 'x', header: '', width: 70, align: 'end', render: (l) => <RowLink label={`Inspect ${l.employee.name}`} onClick={() => setInspect(l)}>Inspect</RowLink> },
  ];

  return (
    <>
      <PaySection title={meta.label}>
        <div className="flex flex-wrap items-center gap-3">
          <SearchField value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search employee / ID" aria-label="Search employee or ID" className="min-w-[240px] flex-1 sm:max-w-[433px]" />
          <div className="ml-auto flex items-center gap-3">
            <Select size="sm" options={STATUSES} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Status" className="w-[160px]" />
            <Button size="sm" onClick={() => setAdding(true)} disabled={locked} title={locked ? `The run is ${status.toLowerCase()}; return it to change inputs` : undefined}>
              {locked ? <RiLockLine /> : <RiAddLine />}
              {meta.add}
            </Button>
          </div>
        </div>
        <div className="mt-4">
          <DataTable label={`${meta.label} inputs`} columns={columns} rows={rows} rowKey={(i) => i.ref} empty={query || filter !== STATUSES[0] ? 'No matching records.' : 'No actions recorded yet.'} minWidth={900} pageSize={7} />
        </div>
      </PaySection>

      {source === 'compensation' && (
        <PaySection title="Current employee compensation" className="mt-8">
          <DataTable label="Current employee compensation" columns={compColumns} rows={comp} rowKey={(l) => l.employee.id} onRowClick={setInspect} empty="No matching records." minWidth={880} pageSize={7} />
        </PaySection>
      )}

      <AddInputDrawer source={source} open={adding} onClose={() => setAdding(false)} />
      <PayDetailDrawer line={inspect ? (lines.find((l) => l.employee.id === inspect.employee.id) ?? null) : null} onClose={() => setInspect(null)} />

      <Dialog
        open={!!reviewing}
        onClose={() => setReviewing(null)}
        title={reviewing ? `Review ${reviewing.ref}` : ''}
        description="Approving it counts it in this run. A second person should approve inputs they didn’t enter."
        footer={
          <>
            <Button
              variant="neutral-stroke"
              className="text-state-error"
              onClick={() => {
                if (reviewing) setInputStatus(reviewing.ref, 'Rejected');
                setReviewing(null);
              }}
            >
              Reject
            </Button>
            <Button
              onClick={() => {
                if (reviewing) setInputStatus(reviewing.ref, 'Approved');
                setReviewing(null);
              }}
            >
              Approve
            </Button>
          </>
        }
      >
        {reviewing && (
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-paragraph-sm">
            <dt className="text-text-sub-600">Employee</dt>
            <dd className="text-text-strong-950">{name(reviewing.employeeId)} · {reviewing.employeeId}</dd>
            <dt className="text-text-sub-600">Item</dt>
            <dd className="text-text-strong-950">{reviewing.item}</dd>
            <dt className="text-text-sub-600">Effective</dt>
            <dd className="text-text-strong-950">{reviewing.end ? `${reviewing.effective} → ${reviewing.end}` : reviewing.effective}</dd>
            <dt className="text-text-sub-600">Amount</dt>
            <dd className="text-label-sm text-text-strong-950">SSP {fmt(reviewing.amount)}</dd>
          </dl>
        )}
      </Dialog>
    </>
  );
}
