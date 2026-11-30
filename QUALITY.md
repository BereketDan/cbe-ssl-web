# Frontend quality and rollout

## First pass

Scope included the English sign-in flow and representative employee and payroll workflows. Chromium captures included the 390 px phone layout. Existing browser tests exercise the 820 px tablet layout and desktop routes. The CBE palette and Align UI components guided the fixes.

| Severity (0–4) | Observed issue | Change |
|---|---|---|
| 3 | The sidebar consumed most of the viewport in `test-results/quality-first-pass/overview-mobile.png` and `employee-new-mobile.png`. | A compact header opens a focus-managed navigation drawer on phones and tablets. |
| 3 | Tables and fixed-width pagination caused sideways scrolling across several modules. | Pagination wraps on small screens and wide tables have keyboard-focusable scroll regions. |
| 2 | The muted text visible in `login-mobile.png` was difficult to read. Axe also found contrast and accessible naming issues in signed-in views. | Improved shared text contrast, marked up profile definitions properly, and fixed labels on selected controls. |
| 2 | The branding request briefly showed a broken image in the dashboard capture when the optional seal file was missing. | The local drawing is the initial render when there is no exported seal. |

The login screen already had a clear primary action, and the protected shell already provided a skip link and route-level loading and error boundaries. Screenshot findings were checked with browser interaction and axe. Screen-reader and physical-device checks remain open.

A local production-build Chromium check of sign-in recorded LCP of 868 ms at 390 px and 168 ms at 1440 px, with layout-shift sums below 0.001. These were unthrottled local runs with reduced motion. INP and field percentiles still need representative interaction and traffic data. [Core Web Vitals measurement guidance](https://web.dev/articles/vitals-measurement-getting-started)

## Status by priority

| # | Area | Applied or next condition |
|---|---|---|
| 1 | Accessibility | Improved contrast, labels, skip-link destination, dialog focus, and scrollable tables. Keep the axe suite and add manual assistive-technology coverage. |
| 2 | Performance and Core Web Vitals | Skip Three.js on narrow screens and with reduced motion. `NEXT_PUBLIC_LOG_WEB_VITALS=1` logs LCP, INP, and CLS in the browser for local QA. Establish a production field baseline before treating the metrics as a release target. |
| 3 | Loading and errors | Kept route loading/error UI, added an offline notice and actionable auth failures, and limited page error logs to an error reference. |
| 4 | XSS, CSRF, secure storage | Production auth uses NestJS by default. Requests are origin-checked, redirects are normalized, auth cookies are HTTP-only, and reset links suppress referrers. The existing CSP still permits inline code. Nonce-based CSP and a complete security review are open. |
| 5 | Responsive and mobile | Responsive shell, mobile navigation, wrapping headers and pagination, and contained table overflow. |
| 6 | Integration, E2E, visual and axe | Added a production-auth integration check, mobile behavior regressions, and cross-engine smoke checks. Keep useful screenshots as test evidence and establish a stable visual baseline before using pixel comparisons as a gate. |
| 7 | Browser compatibility | Chromium runs the app suite. Firefox and WebKit cover mobile sign-in and reduced motion. Full cross-browser workflows and physical Safari testing are open. |
| 8 | Forms | Auth forms submit via POST. Verification resend and password reset use the real service in backend mode. Existing field validation remains in place. Server validation for ERP writes belongs with the module APIs. |
| 9 | State and server data | Auth state has a server-owned production path. The Employee directory, profiles, name editing and initial onboarding have an opt-in PostgreSQL path. Other ERP screens need their own API and persistence contracts. |
| 10 | Internationalization and RTL | The interface declares English and the Amharic brand text is marked with its language. Removed a selector that did not translate the interface. Approved translations and a supported RTL locale are needed for a full rollout. |
| 11 | SEO and semantics | Internal ERP pages use no-index metadata. Semantic fixes include the main focus target and employee profile definitions. |
| 12 | Design system | Reused Align UI-derived tokens, dialogs, drawers, table and pagination components. |
| 13 | Monitoring | Health endpoints, local reference logging and opt-in browser metrics are available. A production collector and alert routing need an approved destination and retention policy. |
| 14 | Offline and network | Users get an offline notice and can retry failed sign-out. Employee and payroll data stay out of offline caches. |
| 15 | CI/CD and flags | Added GitHub Actions checks and scoped auth and QA-metrics settings. Deployment requires a host and production secrets. |
| 16 | Web Workers and Service Workers | Revisit compute workers after profiling a confirmed main-thread bottleneck. A Service Worker does not fit the current authenticated data and offline policy. |
| 17 | WebSockets | Revisit if a backend provides live approval or notification events with authenticated subscriptions. |
| 18 | IndexedDB | Browser preferences can stay in local storage. Sensitive records and identity tokens need server-side persistence. |
| 19 | Advanced CSS | Live directory filters use a container query and fall back to a single-column grid. Evaluate subgrid and cascade layers when a specific alignment or stylesheet problem warrants them. |
| 20 | Privacy and data protection | No new telemetry is uploaded. Passwords and verification codes stay out of form URLs. Review production retention, access, export and deletion rules before processing real employee data. |
| 21 | Profiling and memory | Avoid the mobile WebGL allocation and keep animation cleanup. Verify long-running behavior on representative hardware and data sizes. |
| 22 | Progressive enhancement | Live directory filters use a native GET form, and profile navigation uses links. In a JavaScript-disabled browser, the signed-in route's streaming boundary leaves the directory content hidden. Full JavaScript-free directory and authentication flows remain open. |
| 23 | Frontend architecture | Keep the existing route-based Next.js app and shared components. Micro-frontends would add operational overhead without an independent deployment need. |

## Advanced rollout

1. Fit the live employee filters to their container while keeping native form submission and links. Disable speculative prefetch for directory data and employee profiles.
2. Profile the directory and sign-in on representative devices and data sizes. Measure route requests, interaction latency and repeated-navigation memory use. Add a Web Worker only if traces identify expensive client computation.
3. Review retention, deletion, audit access and telemetry purposes before adding data collection. Evaluate consent when a specific optional collection or storage purpose is proposed. Keep employee records, payroll, credentials and tokens out of IndexedDB and Service Worker caches. Consider local persistence only for a concrete, non-sensitive preference.
4. Extend progressive enhancement to critical read flows. Evaluate container queries, subgrid and cascade layers against specific layout or stylesheet needs.
5. Start real-time delivery when approvals or notifications have a concrete freshness requirement and backend events. Validate tenant scope, reconnect behavior and event delivery before choosing server-sent events or WebSockets.
6. Keep modules organized around their routes and domain APIs. Revisit micro-frontends if independently owned features need independent deployments.

### Phase 2 performance baseline

Local production Next.js build with NestJS, a disposable Better Auth database, and embedded PostgreSQL over loopback. The tenant had 5,000 synthetic employee rows plus two check records. Chromium ran at 1440 × 900 with normal CPU speed and at 390 × 844 with 4× CPU slowdown. Network latency was unthrottled.

| Measurement | Desktop | Mobile simulation |
|---|---:|---:|
| Sign-in LCP, median of three navigations | 88 ms | 128 ms |
| Search submission to visible 500-match result, median of three | 437 ms | 606 ms |
| Page 2 document navigation to visible results, median of three | 690 ms | 356 ms |
| JavaScript heap after 2, 6 and 12 profile round trips | 4,178 / 4,163 / 4,173 KiB | 3,813 / 3,678 / 3,879 KiB |

The first sign-in navigation measured 284 ms on desktop and 260 ms on mobile. Desktop rendered a WebGL canvas and mobile used the static artwork. Heap readings were collected after forced garbage collection in Chromium and cover document navigations. They do not measure GPU memory or heap retention during a long single-page session. These are local diagnostic readings, so comparisons across devices or against production traffic need further data.

During profiling, the client-side Next link stalled when changing the directory query string. The baseline uses direct document navigation for page 2. The pagination controls now use normal links that request a fresh directory document and preserve the search and department filters in the URL.

The production retest passed Next and Previous clicks on both viewport sizes and preserved the search term when advancing to page 2. Median click-to-result timing was 743 ms on desktop and 688 ms on mobile simulation. Those runs start with a real click and are a separate measurement from the direct-navigation baseline. Chromium observed no long tasks in the measured search result documents. The first mobile sign-in load recorded two long tasks of 141 ms and 51 ms. Their source needs a trace before choosing an optimization or moving work into a Web Worker.

Run `npm run backend:build`, `npm run build`, then `npm run test:integration` to verify the production auth gateway with an isolated SQLite database. Use `npm run test:e2e` for the browser suite. The test-only local demo auth mode belongs on loopback, never on the deployed host.
