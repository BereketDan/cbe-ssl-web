/* Session timings, shared by the server (lib/session.ts) and the browser
   (the idle timer). Nothing secret lives here. */
export const PENDING_MINUTES = 10; // time allowed between password and code
export const SESSION_HOURS = 12; // without "Keep me logged in"
export const REMEMBER_DAYS = 7; // with it
export const IDLE_MINUTES = 15; // signed out after this long without activity
export const IDLE_WARNING_SECONDS = 60; // warning shown before that
