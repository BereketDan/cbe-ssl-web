import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Inter } from 'next/font/google';
import { WebVitals } from '@/components/layout/web-vitals';
import './globals.css';

const inter = Inter({ subsets: ['latin'], axes: ['opsz'], variable: '--font-inter', display: 'swap' });

export const metadata: Metadata = {
  title: 'CBE SSL',
  description: 'Subsidiary ERP for the Commercial Bank of Ethiopia',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="font-sans">
        {process.env.NEXT_PUBLIC_LOG_WEB_VITALS === '1' && <WebVitals />}
        {children}
      </body>
    </html>
  );
}
