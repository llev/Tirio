/* ============================================================
   Tirio — anonymous feedback capture (Supabase)
   ------------------------------------------------------------
   Saves a single "How did it go?" verdict per tap. No login.
   NO personal or child data is ever sent — only an anonymous
   device id, a static content id, and one of a few fixed values.
   Every write fails silently: feedback must never break the app.
   ============================================================ */

/* ------------------------------------------------------------------
   ▼▼▼  PASTE YOUR SUPABASE VALUES HERE  ▼▼▼
   Both of these are the *public* project URL + anon key from
   Supabase → Project Settings → API. They are safe to ship in the
   browser: the table is protected by an INSERT-only RLS policy.
   Do NOT paste the service_role / secret key here.
   ------------------------------------------------------------------ */
const SUPABASE_URL = 'https://ihmewnfkdbjblrfbrmen.supabase.co';       // e.g. 'https://abcdefgh.supabase.co'
const SUPABASE_ANON_KEY = 'sb_publishable_KhOCcGJryHtrjhfLuLWZkw_9v9bZwY_';  // the long "anon public" key
/* ▲▲▲  (leave both empty and the app just skips saving) ▲▲▲ */

import { getAnonId } from './anon-id';
import { track } from './analytics';

/**
 * Insert one feedback row. Fire-and-forget — never throws, never
 * blocks the UI. Returns quietly on any error (offline, blocked,
 * misconfigured, etc.).
 */
export async function submitFeedback(
  targetType: string,
  targetId: string,
  value: string,
  note: string | null = null,
): Promise<void> {
  // Behaviour event → PostHog (durable record still goes to Supabase below).
  track('feedback_given', { target_id: targetId, target_type: targetType, value });

  try {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return; // not configured yet
    const anon_id = getAnonId();
    if (!anon_id) return;

    await fetch(`${SUPABASE_URL}/rest/v1/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        anon_id,
        target_type: targetType,
        target_id: targetId,
        value,
        note,
      }),
      keepalive: true, // let the write finish even if the view unmounts
    });
  } catch {
    /* fail silently — feedback is best-effort only */
  }
}
