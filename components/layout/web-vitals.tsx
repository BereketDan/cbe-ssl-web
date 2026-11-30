'use client';

import { useReportWebVitals } from 'next/web-vitals';

const report: Parameters<typeof useReportWebVitals>[0] = ({ name, value, rating }) => {
  if (name === 'LCP' || name === 'INP' || name === 'CLS') {
    console.info('[Web Vitals]', { name, value, rating });
  }
};

export function WebVitals() {
  useReportWebVitals(report);
  return null;
}
