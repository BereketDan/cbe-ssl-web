'use client';

import { useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { RiCloseLine, RiFileTextLine, RiInformationFill, RiSearch2Line, RiUploadCloud2Line } from '@remixicon/react';
import { useLeave } from '@/components/leave/leave-shell';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { FieldSelect } from '@/components/ui/field-select';
import { Input } from '@/components/ui/input';
import { employees } from '@/lib/data/employees';
import { LEAVE_TYPES, workingDays, type LeaveType } from '@/lib/data/leave';
import { cn } from '@/lib/cn';

/* Leave / Requests / Apply for Leave Drawer. Find employee narrows the
   Employee list (up to 20 results, as the hint says); the working-day
   count updates as the dates change; Reason counts to 200; the upload
   area takes a click or a dropped file (JPEG, PNG, PDF, MP4, 50 MB). */
const MAX_REASON = 200;
const MAX_BYTES = 50 * 1024 * 1024;
const ACCEPT = ['image/jpeg', 'image/png', 'application/pdf', 'video/mp4'];
const EXT_FOR: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'application/pdf': ['.pdf'],
  'video/mp4': ['.mp4'],
};

type Errors = Partial<Record<'employee' | 'type' | 'start' | 'end' | 'file', string>>;

export function ApplyDrawer({ open, onClose, onSubmitted }: { open: boolean; onClose: () => void; onSubmitted: (id: string) => void }) {
  const { addRequest } = useLeave();
  const [find, setFind] = useState('');
  const [employeeId, setEmployeeId] = useState('');
  const [type, setType] = useState<LeaveType | ''>('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => {
    const q = find.trim().toLowerCase();
    return employees.filter((e) => !q || `${e.name} ${e.id}`.toLowerCase().includes(q)).slice(0, 20);
  }, [find]);
  const days = start && end ? workingDays(start, end) : 0;

  function reset() {
    setFind('');
    setEmployeeId('');
    setType('');
    setStart('');
    setEnd('');
    setReason('');
    setFile(null);
    setErrors({});
  }

  function close() {
    reset();
    onClose();
  }

  function pickFile(f: File | undefined) {
    if (!f) return;
    const ext = f.name.slice(f.name.lastIndexOf('.')).toLowerCase();
    /* the extension and the browser's type must agree, so a renamed program is refused */
    if (!ACCEPT.includes(f.type) || !EXT_FOR[f.type]?.includes(ext)) return setErrors((e) => ({ ...e, file: 'Use a JPEG, PNG, PDF or MP4 file.' }));
    if (f.size === 0) return setErrors((e) => ({ ...e, file: 'That file is empty.' }));
    if (f.size > MAX_BYTES) return setErrors((e) => ({ ...e, file: 'That file is over 50 MB.' }));
    setErrors((e) => ({ ...e, file: undefined }));
    setFile(f);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files[0]);
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Errors = {};
    if (!employeeId) next.employee = 'Choose an employee.';
    if (!type) next.type = 'Choose a leave type.';
    if (!start) next.start = 'Add a start date.';
    if (!end) next.end = 'Add an end date.';
    else if (start && end < start) next.end = 'End date is before the start date.';
    else if (start && workingDays(start, end) === 0) next.end = 'These dates have no working days.';
    setErrors(next);
    if (Object.keys(next).length) return;

    const emp = employees.find((x) => x.id === employeeId)!;
    const id = addRequest({
      employeeId: emp.id,
      name: emp.name,
      role: emp.role,
      department: emp.department,
      type: type as LeaveType,
      start,
      end,
      reason: reason.trim() || undefined,
      evidence: file?.name,
    });
    reset();
    onSubmitted(id);
  }

  return (
    <Drawer
      open={open}
      onClose={close}
      title="Apply for leave"
      footer={
        <>
          <Button variant="neutral-stroke" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" form="apply-leave">
            Submit request
          </Button>
        </>
      }
    >
      <form id="apply-leave" onSubmit={submit} noValidate>
        <DrawerSection label="Request information" />
        <div className="flex flex-col gap-3 p-5">
          <Input
            label="Find employee"
            leadingIcon={<RiSearch2Line />}
            placeholder="Name or staff ID"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            hint={
              <>
                <RiInformationFill className="size-4 text-text-soft-400" aria-hidden />
                Search results show up to 20 employees.
              </>
            }
          />
          <FieldSelect
            label="Employee"
            required
            placeholder={matches.length ? `Select from ${matches.length} result${matches.length === 1 ? '' : 's'}` : 'No matches'}
            options={matches.map((m) => `${m.name} · ${m.id}`)}
            value={(() => {
              const m = employees.find((x) => x.id === employeeId);
              return m ? `${m.name} · ${m.id}` : '';
            })()}
            onChange={(e) => setEmployeeId(e.target.value.split(' · ').pop() ?? '')}
            invalid={!!errors.employee}
            hint={errors.employee}
          />
          <FieldSelect
            label="Leave type"
            required
            placeholder="Select leave type"
            options={LEAVE_TYPES}
            value={type}
            onChange={(e) => setType(e.target.value as LeaveType)}
            invalid={!!errors.type}
            hint={errors.type}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Start date" required type="date" value={start} onChange={(e) => setStart(e.target.value)} invalid={!!errors.start} hint={errors.start} />
            <Input label="End date" required type="date" min={start || undefined} value={end} onChange={(e) => setEnd(e.target.value)} invalid={!!errors.end} hint={errors.end} />
          </div>
          {days > 0 && (
            <p className="animate-[rise_200ms_ease-out_both] text-paragraph-xs text-text-sub-600" aria-live="polite">
              {days} working day{days === 1 ? '' : 's'}
            </p>
          )}
          <div className="flex flex-col gap-1">
            <label htmlFor="leave-reason" className="text-label-sm text-text-strong-950">
              Reason <span className="text-paragraph-sm text-text-sub-600">(Optional)</span>
            </label>
            <div className="rounded-10 bg-bg-white-0 shadow-regular-xs ring-1 ring-inset ring-stroke-soft-200 transition duration-200 ease-out hover:bg-bg-weak-50 focus-within:bg-bg-white-0 focus-within:ring-stroke-strong-950">
              <textarea
                id="leave-reason"
                rows={3}
                maxLength={MAX_REASON}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Describe the reason for this leave..."
                className="block w-full resize-none bg-transparent px-3 pt-2.5 text-paragraph-sm text-text-strong-950 outline-none placeholder:text-text-soft-400"
              />
              <p className={cn('px-3 pb-2 text-right text-subheading-2xs', reason.length >= MAX_REASON ? 'text-state-error' : 'text-text-soft-400')}>
                {reason.length}/{MAX_REASON}
              </p>
            </div>
          </div>
        </div>

        <DrawerSection label="Supporting evidence" />
        <div className="p-5">
          {file ? (
            <div className="flex animate-[rise_200ms_ease-out_both] items-center gap-3 rounded-xl p-3 ring-1 ring-inset ring-stroke-soft-200">
              <RiFileTextLine aria-hidden className="size-6 shrink-0 text-text-sub-600" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-label-sm text-text-strong-950">{file.name}</p>
                <p className="text-paragraph-xs text-text-sub-600">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
              <button
                type="button"
                aria-label="Remove file"
                onClick={() => setFile(null)}
                className="flex size-6 items-center justify-center rounded-md text-text-soft-400 transition duration-200 ease-out hover:bg-bg-weak-50 hover:text-text-strong-950"
              >
                <RiCloseLine className="size-5" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                'flex flex-col items-center gap-5 rounded-xl border border-dashed bg-bg-white-0 p-8 text-center transition duration-200 ease-out',
                dragging ? 'scale-[1.01] border-primary-base bg-[#9F338E]/[.04]' : 'border-stroke-sub-300',
                errors.file && 'border-state-error',
              )}
            >
              <RiUploadCloud2Line aria-hidden className={cn('size-6 transition-transform duration-200 ease-out', dragging ? '-translate-y-1 text-primary-base' : 'text-text-sub-600')} />
              <div>
                <p className="text-label-sm text-text-strong-950">Choose a file or drag & drop it here.</p>
                <p className="mt-1.5 text-paragraph-xs text-text-sub-600">JPEG, PNG, PDF, and MP4 formats, up to 50 MB.</p>
              </div>
              <Button variant="neutral-stroke" size="xs" onClick={() => fileRef.current?.click()}>
                Browse File
              </Button>
              <input ref={fileRef} type="file" accept=".jpg,.jpeg,.png,.pdf,.mp4" className="sr-only" tabIndex={-1} onChange={(e) => pickFile(e.target.files?.[0])} />
            </div>
          )}
          {errors.file && <p className="mt-2 text-paragraph-xs text-state-error">{errors.file}</p>}
        </div>
      </form>
    </Drawer>
  );
}
