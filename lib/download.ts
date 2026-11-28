/* Safe file downloads used by every Export / Download button. */

/* A cell that starts with = + - @ (or a tab / return) can run as a formula
   when the CSV is opened in Excel ("CSV injection"). Those get a leading
   apostrophe, which Excel shows as plain text. Real numbers, including
   negatives like -1200.50, are left alone. */
export function csvCell(v: string | number) {
  if (typeof v === 'number') return String(v);
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d[\d,]*(\.\d+)?$/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: (string | number)[][]) {
  /* the BOM makes Excel read the file as UTF-8 (names in Amharic, “—”, etc.) */
  return '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
}

/* turns any title into a safe file name: letters, digits and dashes */
export function safeFileName(name: string, ext: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'export';
  return `${base}.${ext}`;
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  /* revoking straight away cancels the download in some browsers */
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const escapeHtml = (v: string | number) =>
  String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
