'use client';

import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { RiCloseLine } from '@remixicon/react';
import { useReports } from '@/components/report/report-shell';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerSection } from '@/components/ui/drawer';
import { FieldSelect } from '@/components/ui/field-select';
import { Input } from '@/components/ui/input';
import { FORMATS, FREQUENCIES, libraryReports, type ExportFormat, type Frequency, type Schedule } from '@/lib/data/report';
import { employees } from '@/lib/data/employees';

/* Report / Schedules / Create Schedule Drawer, also used to edit a row.
   Fields are the file's: name, report, frequency, format, next run date and
   time (Africa/Nairobi). Recipients are added here too, since the table
   has a Recipients column but the file's drawer has no way to set them. */
type Draft = { name: string; reportId: string; frequency: Frequency; format: ExportFormat; nextRun: string; time: string; recipients: string[] };

const today = () => new Date().toISOString().slice(0, 10);
const fresh = (): Draft => ({ name: 'Recurring report', reportId: 'RPT-01', frequency: 'Monthly', format: 'PDF', nextRun: '', time: '09:00', recipients: [] });
const reportLabel = (id: string) => libraryReports.find((r) => r.id === id)?.name ?? '';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ScheduleDrawer({ open, editing, onClose }: { open: boolean; editing: Schedule | null; onClose: () => void }) {
  const { saveSchedule, toast } = useReports();
  const [draft, setDraft] = useState<Draft>(fresh);
  const [person, setPerson] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'nextRun' | 'time' | 'person', string>>>({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setPerson('');
    setDraft(editing ? { name: editing.name, reportId: editing.reportId, frequency: editing.frequency, format: editing.format, nextRun: editing.nextRun, time: editing.time, recipients: editing.recipients } : fresh());
  }, [open, editing]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  function addPerson() {
    const v = person.trim();
    if (!v) return;
    const known = employees.find((e) => e.name.toLowerCase() === v.toLowerCase());
    const value = known?.name ?? v;
    if (!known && !EMAIL.test(v)) return setErrors((e) => ({ ...e, person: 'Pick someone from the list or type an email address.' }));
    if (!draft.recipients.includes(value)) set('recipients', [...draft.recipients, value]);
    setPerson('');
    setErrors((e) => ({ ...e, person: undefined }));
  }

  function onPersonKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      addPerson();
    } else if (e.key === 'Backspace' && !person && draft.recipients.length) {
      set('recipients', draft.recipients.slice(0, -1));
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!draft.name.trim()) next.name = 'Give the schedule a name.';
    if (!draft.nextRun) next.nextRun = 'Pick the first run date.';
    else if (draft.nextRun < today()) next.nextRun = 'The first run can’t be in the past.';
    if (!draft.time) next.time = 'Pick a time.';
    setErrors(next);
    if (Object.keys(next).length) return;
    saveSchedule({ ...draft, name: draft.name.trim(), id: editing?.id });
    toast(editing ? `${draft.name.trim()} updated` : `${draft.name.trim()} scheduled · first run ${draft.nextRun} ${draft.time} EAT`);
    onClose();
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editing ? 'Edit report schedule' : 'Create report schedule'}
      footer={
        <>
          <Button variant="neutral-stroke" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="schedule-form">
            Save Schedule
          </Button>
        </>
      }
    >
      <form id="schedule-form" onSubmit={submit} noValidate>
        <div className="flex flex-col gap-3 p-5">
          <Input label="Schedule name" value={draft.name} onChange={(e) => set('name', e.target.value)} invalid={!!errors.name} hint={errors.name} />
          <FieldSelect
            label="Report"
            placeholder="Choose a report"
            options={libraryReports.map((r) => r.name)}
            value={reportLabel(draft.reportId)}
            onChange={(e) => set('reportId', libraryReports.find((r) => r.name === e.target.value)?.id ?? draft.reportId)}
          />
          <FieldSelect label="Frequency" placeholder="Choose" options={FREQUENCIES} value={draft.frequency} onChange={(e) => set('frequency', e.target.value as Frequency)} />
          <FieldSelect label="Format" placeholder="Choose" options={FORMATS} value={draft.format} onChange={(e) => set('format', e.target.value as ExportFormat)} />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Next run date"
              type="date"
              min={today()}
              value={draft.nextRun}
              onChange={(e) => set('nextRun', e.target.value)}
              invalid={!!errors.nextRun}
              hint={errors.nextRun}
            />
            <Input
              label="Time · Africa/Nairobi"
              type="time"
              value={draft.time}
              onChange={(e) => set('time', e.target.value)}
              invalid={!!errors.time}
              hint={errors.time}
            />
          </div>
        </div>

        <DrawerSection label="Recipients" />
        <div className="p-5">
          <Input
            label="Add people or email addresses"
            list="schedule-people"
            value={person}
            onChange={(e) => {
              setPerson(e.target.value);
              setErrors((x) => ({ ...x, person: undefined }));
            }}
            onKeyDown={onPersonKey}
            onBlur={addPerson}
            placeholder="Type a name, press Enter"
            invalid={!!errors.person}
            hint={errors.person}
          />
          <datalist id="schedule-people">
            {employees.map((e) => (
              <option key={e.id} value={e.name} />
            ))}
          </datalist>
          {draft.recipients.length > 0 ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {draft.recipients.map((r) => (
                <li key={r} className="flex h-7 animate-[rise_200ms_ease-out_both] items-center gap-1 rounded-full bg-bg-weak-50 pl-2.5 pr-1 text-label-xs text-text-strong-950">
                  {r}
                  <button
                    type="button"
                    aria-label={`Remove ${r}`}
                    onClick={() => set('recipients', draft.recipients.filter((x) => x !== r))}
                    className="flex size-5 items-center justify-center rounded-full text-text-soft-400 transition duration-200 ease-out hover:bg-bg-white-0 hover:text-text-strong-950"
                  >
                    <RiCloseLine className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-paragraph-xs text-text-soft-400">No one yet. The report is still generated and kept in Export history.</p>
          )}
        </div>
      </form>
    </Drawer>
  );
}
