'use client';

import { useEffect } from 'react';
import { DEFAULT_PREFERENCES, TABS, TIMEZONES, type Preferences } from '@/lib/data/settings';

/* Settings › Preferences are kept in this browser (localStorage) and
   applied to the whole app as data attributes on <html>, which
   app/globals.css reads: compact / comfortable table rows, large text and
   reduced motion. */
const KEY = 'cbe.preferences';

/* Anything read back from storage is checked value by value: a hand-edited
   or out-of-date entry falls back to the default instead of breaking pages. */
const ALLOWED: { [K in keyof Preferences]?: readonly Preferences[K][] } = {
  dateFormat: ['Day / month / year', 'Month / day / year', 'Year-month-day'],
  timeFormat: ['24-hour', '12-hour'],
  density: ['Compact', 'Standard', 'Comfortable'],
  textSize: ['Standard', 'Large'],
  timezone: TIMEZONES,
  defaultTab: TABS,
};

function clean(raw: unknown): Preferences {
  const p = { ...DEFAULT_PREFERENCES };
  if (!raw || typeof raw !== 'object') return p;
  const r = raw as Record<string, unknown>;
  for (const k of Object.keys(ALLOWED) as (keyof typeof ALLOWED)[]) {
    if ((ALLOWED[k] as readonly unknown[]).includes(r[k])) (p as Record<string, unknown>)[k] = r[k];
  }
  if (typeof r.rowsPerPage === 'number' && Number.isInteger(r.rowsPerPage) && r.rowsPerPage >= 5 && r.rowsPerPage <= 100) p.rowsPerPage = r.rowsPerPage;
  if (typeof r.reduceMotion === 'boolean') p.reduceMotion = r.reduceMotion;
  return p;
}

export function loadPreferences(): Preferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function applyPreferences(p: Pick<Preferences, 'density' | 'textSize' | 'reduceMotion'>) {
  const html = document.documentElement;
  html.dataset.density = p.density.toLowerCase();
  html.dataset.text = p.textSize.toLowerCase();
  html.dataset.motion = p.reduceMotion ? 'reduce' : 'full';
}

export function savePreferences(p: Preferences) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage full or blocked (private mode): still applies for this visit */
  }
  applyPreferences(p);
}

/* mounted once in the app layout so saved preferences apply on every page */
export function PreferencesRoot() {
  useEffect(() => applyPreferences(loadPreferences()), []);
  return null;
}
