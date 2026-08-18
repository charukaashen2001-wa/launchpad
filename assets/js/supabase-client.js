/**
 * Single shared Supabase client for the whole app (public site + admin).
 * Depends on window.__ENV__ (config.js) and the Supabase UMD build being
 * loaded first.
 */
(function () {
  "use strict";

  var env = window.__ENV__ || {};
  var isConfigured =
    env.SUPABASE_URL &&
    env.SUPABASE_ANON_KEY &&
    env.SUPABASE_URL.indexOf("YOUR-PROJECT-REF") === -1;

  var client = null;
  if (isConfigured && window.supabase && window.supabase.createClient) {
    client = window.supabase.createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  } else {
    console.warn(
      "[Launchpad] Supabase is not configured yet. Edit assets/js/config.js with " +
      "your project URL and anon key. Falling back to static content."
    );
  }

  window.LaunchpadSupabase = {
    client: client,
    isConfigured: !!client,
    MEDIA_BUCKET: "media"
  };
})();
