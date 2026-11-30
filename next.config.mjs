import { existsSync } from 'node:fs';

/** @type {import('next').NextConfig} */
const dev = process.env.NODE_ENV !== 'production';

/* What the browser may load. Scripts and styles only from this site (Next
   needs inline and, in development, eval); no framing by other sites; no
   plugins; forms only post here. */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? ' ws: wss:' : ''}`,
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'no-referrer' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  /* HSTS (force HTTPS) belongs on the real HTTPS host or load balancer, not
     here: sent from `next start` on localhost it can lock the browser out of
     http://localhost during development. */
];

const nextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_CBE_SEAL_AVAILABLE: String(existsSync(new URL('./public/brand/cbe-seal.png', import.meta.url))) },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      /* signed-in pages and sign-in answers are never cached or kept by the back button after sign-out */
      { source: '/((?!_next/|brand/|avatars/).*)', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  /* Old profile links (/employee/emp-001/...) land on the prototype profile */
  async redirects() {
    return [
      { source: '/employee/:id(emp-\\d+)', destination: '/employee/profile', permanent: false },
      { source: '/employee/:id(emp-\\d+)/profile', destination: '/employee/profile/details', permanent: false },
      { source: '/employee/:id(emp-\\d+)/:tab(pay|documents|activity)', destination: '/employee/profile/:tab', permanent: false },
    ];
  },
};

export default nextConfig;
