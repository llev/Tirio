/* ============================================================
   Tirio — product analytics (PostHog)
   ------------------------------------------------------------
   Client-only, no login. Every call fails silently: analytics
   must never throw or block the UI. If the key below is empty,
   everything here is a quiet no-op (safe to ship un-configured).

   IMPORTANT: PostHog is booted with our OWN `tirio_anon_id` as its
   distinct_id, so a family's behaviour here and their feedback rows
   in Supabase share one id and can be joined later. (PostHog would
   otherwise mint its own separate random id.)
   ============================================================ */

import type { PostHog } from 'posthog-js';
import { getAnonId } from './anon-id';

/* ------------------------------------------------------------------
   ▼▼▼  PASTE YOUR POSTHOG VALUES HERE  ▼▼▼
   From PostHog → Project Settings. The Project API key is a public,
   write-only ingestion key — safe to ship in the browser. Host is
   your region: 'https://us.i.posthog.com' or 'https://eu.i.posthog.com'.
   ------------------------------------------------------------------ */
const POSTHOG_KEY = 'phc_xmEYTwPoTyvvtaLto8rtdwKb3u5Z4shxEcrHzPXCspjA';                             // e.g. 'phc_xxxxxxxx...'
const POSTHOG_HOST = 'https://eu.i.posthog.com';    // change to us.i.posthog.com if your project is US
/* ▲▲▲  (leave POSTHOG_KEY empty and analytics just no-ops) ▲▲▲ */

let ph: PostHog | null = null;
let started = false;
// Events fired before the async posthog import finishes are buffered here and
// replayed on init — otherwise the first `app_opened` (fired on cold load) races
// the import and gets dropped. Capped so a blocked/never-loading init can't grow it.
const pending: Array<[string, Record<string, unknown> | undefined]> = [];
const PENDING_MAX = 50;

/**
 * Initialise PostHog once, client-side. Safe to call on every mount.
 * No-ops if unconfigured or already started.
 */
export function initAnalytics(): void {
  if (started || typeof window === 'undefined' || !POSTHOG_KEY) return;
  started = true;
  try {
    // Lazy import so posthog-js is only pulled in the browser.
    import('posthog-js').then(({ default: posthog }) => {
      const anonId = getAnonId();
      posthog.init(POSTHOG_KEY, {
        api_host: POSTHOG_HOST,
        // Use OUR anon id as the distinct_id so it matches Supabase feedback.
        bootstrap: anonId ? { distinctID: anonId } : undefined,
        persistence: 'localStorage',

        // We want ONLY the six explicit product events (+ retention from them).
        // Everything below is turned off deliberately:
        //  - This is a single-page custom router, so automatic pageviews are
        //    meaningless — we fire events manually.
        //  - Session replay / autocapture / heatmaps would record on-screen
        //    content and interactions of families and CHILDREN. That collides
        //    with the "no child data" rule, so it must stay off.
        //  - It also stops PostHog loading its extension bundles (recorder,
        //    surveys, dead-clicks, web-vitals), which is where the client-side
        //    runtime errors were coming from.
        capture_pageview: false,
        capture_pageleave: false,
        autocapture: false,
        disable_session_recording: true,
        disable_surveys: true,
        capture_performance: false,
        capture_heatmaps: false,
        capture_dead_clicks: false,
        capture_exceptions: false,
      });
      ph = posthog;
      // Replay anything captured before init finished (e.g. the first app_opened).
      for (const [event, props] of pending) { try { ph.capture(event, props); } catch { /* ignore */ } }
      pending.length = 0;
    }).catch(() => { /* offline / blocked — stay a no-op */ });
  } catch {
    /* fail silently */
  }
}

/**
 * Fire one event. Fire-and-forget — never throws. If posthog is still loading,
 * the event is buffered and replayed on init; if unconfigured, it's a no-op.
 */
export function track(event: string, props?: Record<string, unknown>): void {
  try {
    if (ph) ph.capture(event, props);
    else if (started && pending.length < PENDING_MAX) pending.push([event, props]); // init in flight — buffer
  } catch {
    /* fail silently */
  }
}
