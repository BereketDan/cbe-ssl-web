'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { RiCheckLine, RiLockLine } from '@remixicon/react';
import { useSettings } from '@/components/settings/settings-shell';
import { applyPreferences } from '@/components/settings/preferences';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { CADENCES, DEFAULT_EVENTS, DEFAULT_PREFERENCES, formatWith, TABS, TIMEZONES, WORK_EMAIL, type EventGroup, type Preferences } from '@/lib/data/settings';
import { cn } from '@/lib/cn';

/* A labelled setting row: name and help on the left, control on the right */
function SettingRow({ title, help, children }: { title: string; help: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stroke-soft-200 py-4 last:border-b-0">
      <div className="min-w-0 basis-56 flex-1">
        <p className="text-label-sm text-text-strong-950">{title}</p>
        <p className="text-paragraph-xs text-text-sub-600">{help}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

/* Align UI Switch [1.1]: 28 × 16 track, white knob that slides */
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-4 w-7 shrink-0 rounded-full outline-none transition-colors duration-200 ease-out focus-visible:ring-2 focus-visible:ring-primary-base/40 disabled:cursor-not-allowed disabled:opacity-60',
        checked ? 'bg-primary-base' : 'bg-bg-soft-200',
      )}
    >
      <span className={cn('absolute left-0.5 top-0.5 size-3 rounded-full bg-bg-white-0 shadow-regular-xs transition-transform duration-200 ease-out', checked && 'translate-x-3')} />
    </button>
  );
}

/* a compact segmented control */
function Segments<T extends string>({ value, options, onChange, label }: { value: T; options: T[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-9 items-center rounded-lg bg-bg-weak-50 p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={cn('h-7 rounded-md px-3 text-label-sm transition duration-200 ease-out', value === o ? 'bg-bg-white-0 text-text-strong-950 shadow-regular-xs' : 'text-text-soft-400 hover:text-text-sub-600')}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

/* Save / Discard / Restore defaults, fixed to the bottom of the form */
function SaveBar({ dirty, onSave, onDiscard, onDefaults, saveLabel }: { dirty: boolean; onSave: () => void; onDiscard: () => void; onDefaults: () => void; saveLabel: string }) {
  return (
    <div className="sticky bottom-0 z-10 -mx-4 mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-stroke-soft-200 bg-bg-white-0/90 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8">
      {dirty && <span className="mr-auto animate-[rise_200ms_ease-out_both] text-paragraph-xs text-text-sub-600">Unsaved changes</span>}
      <Button variant="neutral-ghost" onClick={onDefaults}>
        Restore defaults
      </Button>
      <Button variant="neutral-stroke" onClick={onDiscard} disabled={!dirty}>
        Discard change
      </Button>
      <Button onClick={onSave} disabled={!dirty}>
        {saveLabel}
      </Button>
    </div>
  );
}

/* ——— Settings / Preferences / Workspace and Readability ———
   Readability changes preview straight away across the whole app; Save
   keeps them in this browser, Discard puts the saved ones back. */
export function PreferencesView() {
  const { preferences, setPreferences, toast } = useSettings();
  const [d, setD] = useState<Preferences>(preferences);
  useEffect(() => setD(preferences), [preferences]);
  const dirty = JSON.stringify(d) !== JSON.stringify(preferences);

  /* live preview of density, text size and motion */
  useEffect(() => {
    applyPreferences(d);
  }, [d]);
  /* leaving the page without saving puts the saved look back */
  const saved = useRef(preferences);
  saved.current = preferences;
  useEffect(() => () => applyPreferences(saved.current), []);

  const set = <K extends keyof Preferences>(k: K, v: Preferences[K]) => setD((x) => ({ ...x, [k]: v }));
  const sample = new Date(2026, 10, 12, 14, 30);

  return (
    <div className="mt-6">
      <div className="grid gap-x-10 gap-y-6 xl:grid-cols-2">
        <section className="animate-[rise_400ms_ease-out_both]">
          <h2 className="text-label-md text-text-strong-950">Workspace preferences</h2>
          <div className="mt-2">
            <SettingRow title="Interface language" help="English is the supplied interface baseline.">
              <Select size="sm" options={['English']} value={d.language} onChange={() => undefined} aria-label="Interface language" className="w-[200px]" />
            </SettingRow>
            <SettingRow title="Display timezone" help="Display timestamps only; payroll follows policy.">
              <Select size="sm" options={TIMEZONES} value={d.timezone} onChange={(e) => set('timezone', e.target.value)} aria-label="Display timezone" className="w-[200px]" />
            </SettingRow>
            <SettingRow title="Date format" help="Choose how dates appear in this workspace.">
              <Select size="sm" options={['Day / month / year', 'Month / day / year', 'Year-month-day']} value={d.dateFormat} onChange={(e) => set('dateFormat', e.target.value as Preferences['dateFormat'])} aria-label="Date format" className="w-[200px]" />
            </SettingRow>
            <SettingRow title="Time format" help="Use a 12-hour or 24-hour clock.">
              <Segments label="Time format" value={d.timeFormat} options={['24-hour', '12-hour']} onChange={(v) => set('timeFormat', v)} />
            </SettingRow>
            <SettingRow title="Default Settings page" help="The tab shown when opening Settings without a direct link.">
              <Select size="sm" options={TABS} value={d.defaultTab} onChange={(e) => set('defaultTab', e.target.value)} aria-label="Default Settings page" className="w-[200px]" />
            </SettingRow>
            <SettingRow title="Rows per page" help="Applies to requests, activity and notifications.">
              <Select size="sm" options={['8 rows', '12 rows', '20 rows']} value={`${d.rowsPerPage} rows`} onChange={(e) => set('rowsPerPage', parseInt(e.target.value, 10))} aria-label="Rows per page" className="w-[200px]" />
            </SettingRow>
          </div>
        </section>

        <section className="animate-[rise_400ms_ease-out_both]" style={{ animationDelay: '80ms' }}>
          <h2 className="text-label-md text-text-strong-950">Readability &amp; density</h2>
          <div className="mt-2">
            <SettingRow title="Table density" help="Choose tighter or more spacious data rows.">
              <Segments label="Table density" value={d.density} options={['Compact', 'Standard', 'Comfortable']} onChange={(v) => set('density', v)} />
            </SettingRow>
            <SettingRow title="Text size" help="Increase labels, body text and table content.">
              <Segments label="Text size" value={d.textSize} options={['Standard', 'Large']} onChange={(v) => set('textSize', v)} />
            </SettingRow>
            <SettingRow title="Reduce motion" help="Use immediate state changes and quieter transitions.">
              <span className="flex items-center gap-2 text-label-sm text-text-sub-600">
                {d.reduceMotion ? 'Enabled' : 'Off'}
                <Switch label="Reduce motion" checked={d.reduceMotion} onChange={(v) => set('reduceMotion', v)} />
              </span>
            </SettingRow>
          </div>

          <h3 className="mt-6 text-label-sm text-text-strong-950">Display preview</h3>
          <div className="mt-2 overflow-hidden rounded-xl ring-1 ring-inset ring-stroke-soft-200">
            {[
              ['Profile correction reviewed', 'Operations · Juba Head Office'],
              ['Accounts in example scope', 'Fiker@cbe.com.et'],
              ['Last updated', formatWith(d, sample)],
            ].map(([k, v]) => (
              <div key={k} data-cell className="flex items-center justify-between gap-3 border-b border-stroke-soft-200 px-4 py-3 text-paragraph-sm transition-[padding] duration-200 last:border-b-0">
                <span className="text-label-sm text-text-strong-950">{k}</span>
                <span key={v} className="animate-[rise_200ms_ease-out_both] text-text-sub-600">{v}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <SaveBar
        dirty={dirty}
        saveLabel="Save preference"
        onSave={() => {
          setPreferences(d);
          toast('Preferences saved in this browser');
        }}
        onDiscard={() => setD(preferences)}
        onDefaults={() => setD(DEFAULT_PREFERENCES)}
      />
    </div>
  );
}

/* ——— Settings / Notifications / Event and Email Preferences ———
   In-app and email switches per event group. Approvals and security
   alerts can't be fully turned off (the file's rule: required email
   bypasses the optional digest). */
export function NotificationsView() {
  const { events, setEvents, cadence, setCadence, toast } = useSettings();
  const [d, setD] = useState<EventGroup[]>(events);
  const [c, setC] = useState(cadence);
  useEffect(() => setD(events), [events]);
  useEffect(() => setC(cadence), [cadence]);
  const dirty = JSON.stringify(d) !== JSON.stringify(events) || c !== cadence;

  function toggle(key: string, channel: 'inApp' | 'email', v: boolean) {
    setD((list) => list.map((e) => (e.key === key ? { ...e, [channel]: v } : e)));
  }

  return (
    <div className="mt-6">
      <section className="animate-[rise_400ms_ease-out_both]">
        <h2 className="text-label-md text-text-strong-950">Event preferences</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left">
            <thead>
              <tr className="bg-bg-weak-50 text-paragraph-sm text-text-sub-600">
                <th className="rounded-l-lg px-3 py-2 font-normal">Event group</th>
                <th className="px-3 py-2 font-normal">What you receive</th>
                <th className="px-3 py-2 text-center font-normal">In-app</th>
                <th className="rounded-r-lg px-3 py-2 text-center font-normal">Email · simulated</th>
              </tr>
            </thead>
            <tbody>
              {d.map((e, i) => (
                <tr key={e.key} className="animate-[rise_250ms_ease-out_both] border-b border-stroke-soft-200 last:border-b-0" style={{ animationDelay: `${i * 30}ms` }}>
                  <td data-cell className="px-3 py-3.5 text-label-sm text-text-strong-950">
                    <span className="flex items-center gap-1.5">
                      {e.label}
                      {e.required && <RiLockLine aria-label="Required" className="size-3.5 text-text-soft-400" />}
                    </span>
                  </td>
                  <td data-cell className="px-3 py-3.5 text-paragraph-sm text-text-sub-600">{e.what}</td>
                  <td data-cell className="px-3 py-3.5">
                    <span className="flex justify-center">
                      <Switch label={`${e.label} in-app`} checked={e.inApp} disabled={e.required} onChange={(v) => toggle(e.key, 'inApp', v)} />
                    </span>
                  </td>
                  <td data-cell className="px-3 py-3.5">
                    <span className="flex justify-center">
                      <Switch label={`${e.label} email`} checked={e.email} disabled={e.required} onChange={(v) => toggle(e.key, 'email', v)} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-paragraph-xs text-text-soft-400">
          <RiLockLine className="size-3.5" />
          Approvals and security alerts are required and always on.
        </p>
      </section>

      <section className="mt-6 animate-[rise_400ms_ease-out_both] rounded-2xl ring-1 ring-inset ring-stroke-soft-200" style={{ animationDelay: '100ms' }}>
        <div className="px-4">
          <SettingRow title="Email destination" help="Uses your bank-managed work email.">
            <span className="flex items-center gap-1.5 text-label-sm text-text-strong-950">
              <RiCheckLine className="size-4 text-state-success" />
              {WORK_EMAIL}
            </span>
          </SettingRow>
          <SettingRow title="Optional email cadence" help="Required security/approval email, if selected, bypasses optional digest cadence.">
            <Select size="sm" options={CADENCES} value={c} onChange={(e) => setC(e.target.value)} aria-label="Optional email cadence" className="w-[160px]" />
          </SettingRow>
        </div>
      </section>

      <SaveBar
        dirty={dirty}
        saveLabel="Save alert preference"
        onSave={() => {
          setEvents(d);
          setCadence(c);
          toast('Alert preferences saved');
        }}
        onDiscard={() => {
          setD(events);
          setC(cadence);
        }}
        onDefaults={() => {
          setD(DEFAULT_EVENTS);
          setC('Daily');
        }}
      />
    </div>
  );
}
