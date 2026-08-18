/**
 * Shared authentication/authorization helpers for the /admin section.
 *
 * Authentication  -> Supabase Auth session (supabase.auth.getSession()).
 * Authorization   -> the signed-in user must also have a row in
 *                    public.admin_users (checked via the is_admin() RPC,
 *                    which itself just queries that table server-side).
 *
 * Both checks happen against Supabase directly from the browser using the
 * anon key; RLS + the SECURITY DEFINER is_admin() function are what actually
 * enforce this — this file just decides what the UI does with the result
 * (redirect to login, redirect to dashboard, etc). Never trust the client
 * alone: every admin write is re-checked by RLS on the server regardless of
 * what this file does.
 */
window.LaunchpadAdminAuth = (function () {
  "use strict";

  function client() {
    var sb = window.LaunchpadSupabase;
    if (!sb || !sb.isConfigured) {
      throw new Error(
        "Supabase is not configured. Edit assets/js/config.js with your project URL and anon key."
      );
    }
    return sb.client;
  }

  /**
   * Resolves to { session, isAdmin, email } — isAdmin is false if there's no
   * session OR the user isn't in admin_users.
   */
  function getAuthState() {
    return Promise.resolve().then(function () {
      var supa = client(); // may throw synchronously if unconfigured — caught by this .then() wrapper
      return supa.auth.getSession().then(function (res) {
        var session = res.data && res.data.session;
        if (!session) return { session: null, isAdmin: false, email: null };

        return supa
          .from("admin_users")
          .select("id")
          .eq("id", session.user.id)
          .maybeSingle()
          .then(function (adminRes) {
            var isAdmin = !adminRes.error && !!adminRes.data;
            return { session: session, isAdmin: isAdmin, email: session.user.email };
          });
      });
    });
  }

  /** Call at the top of admin/dashboard pages. Redirects if not authorized. */
  function requireAdmin(onReady) {
    getAuthState()
      .then(function (state) {
        if (!state.session) {
          window.location.href = getLoginUrl();
          return;
        }
        if (!state.isAdmin) {
          // Authenticated, but not an admin: sign out fully rather than
          // leaving a half-authenticated session sitting in the browser.
          client()
            .auth.signOut()
            .then(function () {
              window.location.href = getLoginUrl() + "?error=not_admin";
            });
          return;
        }
        onReady(state);
      })
      .catch(function (err) {
        console.error("[Launchpad Admin] auth check failed:", err);
        window.location.href = getLoginUrl() + "?error=config";
      });
  }

  /** Call at the top of the login page. Redirects away if already an admin. */
  function redirectIfAuthenticated(dashboardUrl) {
    getAuthState()
      .then(function (state) {
        if (state.session && state.isAdmin) {
          window.location.href = dashboardUrl;
        }
      })
      .catch(function () {
        /* Supabase not configured yet — let the login page render normally,
           it will show a clear error on submit instead. */
      });
  }

  function getLoginUrl() {
    // Works whether we're at /admin/dashboard/ or already at /admin/
    var path = window.location.pathname;
    if (path.indexOf("/admin/dashboard") !== -1) return "../";
    return "./";
  }

  function signOut(redirectUrl) {
    client()
      .auth.signOut()
      .then(function () {
        window.location.href = redirectUrl;
      });
  }

  return {
    getAuthState: getAuthState,
    requireAdmin: requireAdmin,
    redirectIfAuthenticated: redirectIfAuthenticated,
    signOut: signOut
  };
})();
