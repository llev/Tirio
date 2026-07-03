/* ============================================================
   Tirio — anonymous device id (shared)
   ------------------------------------------------------------
   One random id per device, stored in localStorage under
   `tirio_anon_id`. This is the SINGLE source of that id: both
   feedback (Supabase) and analytics (PostHog) import it, so a
   family's feedback rows and their behaviour can be joined later.
   No login, no personal data — just a random UUID.
   ============================================================ */

const ANON_ID_LS = 'tirio_anon_id';

/** Reuse (or lazily create) this device's anonymous id. */
export function getAnonId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    let id = window.localStorage.getItem(ANON_ID_LS);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(ANON_ID_LS, id);
    }
    return id;
  } catch {
    return null;
  }
}
