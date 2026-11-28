import { describe, expect, it } from 'vitest';
import { csvCell, escapeHtml, safeFileName, toCsv } from '@/lib/download';

describe('csvCell (CSV injection)', () => {
  it.each([
    ['=1+1', "'=1+1"],
    ['+cmd', "'+cmd"],
    ['@SUM(A1)', "'@SUM(A1)"],
    ['-2+3', "'-2+3"],
  ])('neutralises formula %s', (input, out) => {
    expect(csvCell(input)).toBe(out);
  });

  it('leaves real numbers alone, including negatives', () => {
    expect(csvCell('-1200.50')).toBe('-1200.50');
    expect(csvCell('-1,200.50')).toBe('"-1,200.50"');
    expect(csvCell(-5)).toBe('-5');
    expect(csvCell(42)).toBe('42');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('two\nlines')).toBe('"two\nlines"');
  });
});

describe('toCsv', () => {
  it('starts with a BOM and uses Windows line endings', () => {
    const csv = toCsv(['Name', 'Days'], [['Dawit', 3]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe('Name,Days\r\nDawit,3');
  });
});

describe('safeFileName', () => {
  it('keeps only letters, digits and dashes', () => {
    expect(safeFileName('Monthly Headcount / Oct 2026', 'csv')).toBe('monthly-headcount-oct-2026.csv');
    expect(safeFileName('../../etc/passwd', 'csv')).toBe('etc-passwd.csv');
    expect(safeFileName('***', 'pdf')).toBe('export.pdf');
    expect(safeFileName('x'.repeat(200), 'csv').length).toBeLessThanOrEqual(84);
  });
});

describe('escapeHtml', () => {
  it('escapes everything that could open a tag or attribute', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe('&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;');
  });
});
