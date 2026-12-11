/* Inderaloka first-party Supabase browser adapter.
 * Replaces the third-party jsDelivr SDK script to avoid browser storage
 * restrictions on a CDN-hosted script. Implements only the Supabase APIs used
 * by this application: Auth PKCE magic links, PostgREST select/maybeSingle,
 * RPC, and revision polling for cross-device change notifications.
 * This is not a general-purpose replacement for @supabase/supabase-js.
 */
(function (root) {
  'use strict';

  const VERSION = '4.5.2';
  const channels = new Set();

  function base64url(bytes) {
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }
  function randomVerifier() {
    const bytes = new Uint8Array(48);
    crypto.getRandomValues(bytes);
    return base64url(bytes);
  }
  async function sha256(value) {
    return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
  }
  function parseError(payload, status) {
    const message = payload?.msg || payload?.message || payload?.error_description || payload?.error || `Supabase request failed (${status})`;
    const error = new Error(message);
    error.status = status;
    error.code = payload?.code || null;
    error.details = payload?.details || null;
    error.hint = payload?.hint || null;
    return error;
  }

  function createClient(projectUrl, publishableKey, options = {}) {
    if (!projectUrl || !publishableKey) throw new Error('Supabase project URL and publishable key are required.');
    const base = projectUrl.replace(/\/+$/, '');
    const projectRef = new URL(base).hostname.split('.')[0];
    const storageKey = `sb-${projectRef}-auth-token`; // Supabase's default storage key; preserves existing SDK sessions.
    const verifierKey = `inderaloka-supabase-pkce:${projectRef}`;
    let session = null;
    let refreshTimer = null;
    const authListeners = new Set();
    const userHeaders = options.global?.headers || {};

    function readSession() {
      try { session = JSON.parse(localStorage.getItem(storageKey) || 'null'); }
      catch (_) { session = null; }
      if (session && (!session.access_token || !session.refresh_token)) session = null;
      return session;
    }
    function persistSession(next) {
      session = next;
      if (next) localStorage.setItem(storageKey, JSON.stringify(next));
      else localStorage.removeItem(storageKey);
      scheduleRefresh();
    }
    function notify(event) {
      for (const listener of authListeners) {
        try { listener(event, session); } catch (error) { console.error('[Inderaloka Auth listener]', error); }
      }
    }
    function normaliseSession(payload) {
      const expiresIn = Number(payload.expires_in || 3600);
      return {
        ...payload,
        expires_at: Number(payload.expires_at || Math.floor(Date.now() / 1000) + expiresIn),
        token_type: payload.token_type || 'bearer'
      };
    }
    async function rawFetch(path, init = {}, token) {
      const headers = new Headers(init.headers || {});
      headers.set('apikey', publishableKey);
      headers.set('Accept', 'application/json');
      Object.entries(userHeaders).forEach(([key, value]) => headers.set(key, value));
      if (token) headers.set('Authorization', `Bearer ${token}`);
      else headers.set('Authorization', `Bearer ${publishableKey}`);
      if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
      const response = await fetch(base + path, { ...init, headers, cache: 'no-store' });
      let body = null;
      const text = await response.text();
      if (text) {
        try { body = JSON.parse(text); }
        catch (_) { body = text; }
      }
      if (!response.ok) throw parseError(body, response.status);
      return body;
    }
    async function refreshSession() {
      if (!session?.refresh_token) return null;
      const old = session;
      try {
        const payload = await rawFetch('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', body: JSON.stringify({ refresh_token: old.refresh_token })
        });
        const next = normaliseSession(payload);
        persistSession(next);
        notify('TOKEN_REFRESHED');
        return next;
      } catch (error) {
        if (error.status === 400 || error.status === 401) {
          persistSession(null);
          notify('SIGNED_OUT');
        }
        throw error;
      }
    }
    async function ensureSession() {
      if (!session) readSession();
      if (!session) return null;
      if (Number(session.expires_at || 0) <= Math.floor(Date.now() / 1000) + 60) {
        return await refreshSession();
      }
      return session;
    }
    function scheduleRefresh() {
      if (refreshTimer) clearTimeout(refreshTimer);
      refreshTimer = null;
      if (!session?.expires_at) return;
      const ms = Math.max(10000, (Number(session.expires_at) - Math.floor(Date.now() / 1000) - 90) * 1000);
      refreshTimer = setTimeout(() => refreshSession().catch(error => console.warn('[Inderaloka Auth] Token refresh failed:', error.message)), Math.min(ms, 2147483000));
    }

    async function exchangeCodeFromUrl() {
      const currentUrl = new URL(location.href);
      const code = currentUrl.searchParams.get('code');
      if (!code) return false;
      const verifier = localStorage.getItem(verifierKey);
      if (!verifier) throw new Error('Pautan log masuk tidak sepadan dengan sesi pelayar ini. Minta pautan baharu pada peranti ini.');
      const payload = await rawFetch('/auth/v1/token?grant_type=pkce', {
        method: 'POST', body: JSON.stringify({ auth_code: code, code_verifier: verifier })
      });
      persistSession(normaliseSession(payload));
      localStorage.removeItem(verifierKey);
      currentUrl.searchParams.delete('code');
      currentUrl.searchParams.delete('error');
      currentUrl.searchParams.delete('error_description');
      history.replaceState({}, document.title, currentUrl.pathname + currentUrl.search + currentUrl.hash);
      notify('SIGNED_IN');
      return true;
    }

    const auth = {
      async getSession() {
        try {
          await exchangeCodeFromUrl();
          const active = await ensureSession();
          if (active) return { data: { session: active }, error: null };
          return { data: { session: null }, error: null };
        } catch (error) { return { data: { session: null }, error }; }
      },
      onAuthStateChange(callback) {
        authListeners.add(callback);
        setTimeout(() => callback('INITIAL_SESSION', session || readSession()), 0);
        return { data: { subscription: { unsubscribe: () => authListeners.delete(callback) } } };
      },
      async signInWithOtp({ email, options: otpOptions = {} }) {
        try {
          const verifier = randomVerifier();
          const challenge = await sha256(verifier);
          localStorage.setItem(verifierKey, verifier);
          const redirect = otpOptions.emailRedirectTo || location.href;
          await rawFetch('/auth/v1/otp?redirect_to=' + encodeURIComponent(redirect), {
            method: 'POST',
            body: JSON.stringify({
              email,
              create_user: otpOptions.shouldCreateUser !== false,
              code_challenge: challenge,
              code_challenge_method: 's256'
            })
          });
          return { data: { user: null, session: null }, error: null };
        } catch (error) { return { data: { user: null, session: null }, error }; }
      },
      async signOut() {
        try {
          const active = await ensureSession();
          if (active) await rawFetch('/auth/v1/logout', { method: 'POST' }, active.access_token);
        } catch (_) { /* Clear local credentials even if remote sign-out is unavailable. */ }
        persistSession(null);
        notify('SIGNED_OUT');
        return { error: null };
      }
    };

    function from(table) {
      return {
        select(columns = '*') {
          const filters = [];
          return {
            eq(column, value) { filters.push([column, value]); return this; },
            async maybeSingle() {
              try {
                const active = await ensureSession();
                if (!active) throw new Error('Log masuk diperlukan untuk membaca data awan.');
                const query = new URLSearchParams({ select: columns });
                filters.forEach(([column, value]) => query.set(column, 'eq.' + value));
                query.set('limit', '2');
                const rows = await rawFetch(`/rest/v1/${encodeURIComponent(table)}?${query.toString()}`, { method: 'GET' }, active.access_token);
                if (!Array.isArray(rows)) return { data: rows || null, error: null };
                if (rows.length > 1) throw new Error('Rekod awan tidak unik untuk pemilik ini.');
                return { data: rows[0] || null, error: null };
              } catch (error) { return { data: null, error }; }
            }
          };
        }
      };
    }

    async function rpc(functionName, args = {}) {
      try {
        const active = await ensureSession();
        if (!active) throw new Error('Log masuk diperlukan untuk menyimpan data awan.');
        const data = await rawFetch(`/rest/v1/rpc/${encodeURIComponent(functionName)}`, {
          method: 'POST', body: JSON.stringify(args)
        }, active.access_token);
        return { data, error: null };
      } catch (error) { return { data: null, error }; }
    }

    function channel(topic) {
      const filters = [];
      let callback = null;
      let timer = null;
      let lastRevision = 0;
      let stopped = false;
      const channelObject = {
        on(type, filter, handler) {
          if (type === 'postgres_changes') { filters.push(filter); callback = handler; }
          return channelObject;
        },
        subscribe(statusCallback) {
          const filter = filters[0] || {};
          const table = filter.table;
          const ownerFilter = String(filter.filter || '');
          const match = ownerFilter.match(/^owner_id=eq\.(.+)$/);
          const ownerId = match ? match[1] : null;
          if (!table || !ownerId || !callback) {
            statusCallback?.('CHANNEL_ERROR', new Error('Konfigurasi saluran penyegerakan tidak lengkap.'));
            return channelObject;
          }
          stopped = false;
          let first = true;
          const poll = async () => {
            if (stopped || document.hidden || !navigator.onLine) return;
            try {
              const result = await from(table).select('owner_id,payload,revision,updated_at,updated_by,client_id').eq('owner_id', ownerId).maybeSingle();
              if (result.error) throw result.error;
              const row = result.data;
              if (row) {
                const rev = Number(row.revision || 0);
                if (first) lastRevision = Math.max(lastRevision, rev);
                else if (rev > lastRevision) {
                  lastRevision = rev;
                  callback({ eventType: 'UPDATE', new: row, old: null, schema: filter.schema || 'public', table });
                }
              }
              first = false;
            } catch (error) {
              if (!first) console.warn('[Inderaloka Cloud Poll]', error.message);
            }
          };
          statusCallback?.('SUBSCRIBED');
          poll();
          timer = setInterval(poll, 6000);
          const onVisible = () => { if (!document.hidden) poll(); };
          document.addEventListener('visibilitychange', onVisible);
          channelObject._cleanup = () => document.removeEventListener('visibilitychange', onVisible);
          return channelObject;
        },
        unsubscribe() {
          stopped = true;
          if (timer) clearInterval(timer);
          channelObject._cleanup?.();
          channels.delete(channelObject);
          return Promise.resolve('ok');
        }
      };
      channels.add(channelObject);
      return channelObject;
    }

    // Load a persisted session now; token exchange occurs in getSession().
    readSession();
    scheduleRefresh();
    return {
      auth,
      from,
      rpc,
      channel,
      async removeChannel(channelObject) { return channelObject?.unsubscribe ? channelObject.unsubscribe() : 'ok'; },
      async removeAllChannels() { await Promise.all([...channels].map(item => item.unsubscribe())); return 'ok'; },
      __inderalokaAdapter: VERSION
    };
  }

  root.supabase = Object.freeze({ createClient, __inderalokaAdapter: VERSION });
})(window);
