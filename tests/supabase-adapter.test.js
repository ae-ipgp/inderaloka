'use strict';
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');

const source = fs.readFileSync(require.resolve('../supabase-client.js'), 'utf8');
const store = new Map();
const calls = [];
let currentHref = 'https://inderaloka-ds.vercel.app/';
let row = { owner_id: 'owner-1', payload: { schemaVersion: 1 }, revision: 3, updated_at: '2026-12-11T00:00:00Z', client_id: 'client-a' };
const mockFetch = async (input, init = {}) => {
  const url = new URL(String(input));
  calls.push({ url: url.toString(), method: init.method || 'GET', headers: init.headers, body: init.body });
  let payload = {};
  if (url.pathname.endsWith('/auth/v1/otp')) payload = {};
  else if (url.pathname.endsWith('/auth/v1/token')) payload = {
    access_token: 'access-token', refresh_token: 'refresh-token', token_type: 'bearer', expires_in: 3600,
    user: { id: 'owner-1', email: 'aieryl@example.com' }
  };
  else if (url.pathname.endsWith('/rest/v1/inderaloka_state_snapshots')) payload = [row];
  else if (url.pathname.endsWith('/rest/v1/rpc/save_inderaloka_state')) payload = { status: 'saved', revision: 4, updated_at: '2026-12-11T00:01:00Z' };
  else if (url.pathname.endsWith('/auth/v1/logout')) payload = {};
  return { ok: true, status: 200, async text() { return JSON.stringify(payload); } };
};
const listeners = [];
const context = {
  window: {},
  location: {
    get href() { return currentHref; },
    set href(value) { currentHref = value; },
    get origin() { return new URL(currentHref).origin; },
    get pathname() { return new URL(currentHref).pathname; }
  },
  history: { replaceState(_a, _b, url) { currentHref = new URL(url, currentHref).toString(); } },
  document: { title: 'Inderaloka', hidden: false, addEventListener(name, fn) { listeners.push([name, fn]); }, removeEventListener() {} },
  navigator: { onLine: true },
  localStorage: {
    getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem(key, value) { store.set(key, String(value)); },
    removeItem(key) { store.delete(key); }
  },
  fetch: mockFetch,
  crypto: webcrypto,
  TextEncoder,
  URL,
  URLSearchParams,
  Headers,
  btoa,
  console,
  setTimeout(fn) { return { fn }; },
  clearTimeout() {},
  setInterval(fn) { return { fn }; },
  clearInterval() {},
  Date,
  Math,
  JSON,
  Promise,
  Uint8Array,
  String,
  Number,
  Error,
  Object,
  Array,
  RegExp
};
vm.runInNewContext(source, context, { filename: 'supabase-client.js' });

(async () => {
  const client = context.window.supabase.createClient('https://example-project.supabase.co', 'sb_publishable_test');
  assert.equal(client.__inderalokaAdapter, '4.5.2');
  let authEvent = null;
  client.auth.onAuthStateChange(event => { authEvent = event; });

  const otp = await client.auth.signInWithOtp({ email: 'aieryl@example.com', options: { emailRedirectTo: 'https://inderaloka-ds.vercel.app/' } });
  assert.equal(otp.error, null);
  const otpCall = calls.find(call => call.url.includes('/auth/v1/otp'));
  assert.ok(otpCall, 'magic-link request should use Supabase Auth endpoint');
  const otpBody = JSON.parse(otpCall.body);
  assert.equal(otpBody.code_challenge_method, 's256');
  assert.ok(otpBody.code_challenge);
  assert.equal(otpBody.email, 'aieryl@example.com');

  currentHref = 'https://inderaloka-ds.vercel.app/?code=one-time-auth-code';
  const sessionResult = await client.auth.getSession();
  assert.equal(sessionResult.error, null);
  assert.equal(sessionResult.data.session.user.id, 'owner-1');
  assert.equal(authEvent, 'SIGNED_IN');
  assert.ok(!currentHref.includes('code='), 'auth code must be removed from the visible URL after exchange');
  assert.ok(store.has('sb-example-project-auth-token'), 'session must use first-party origin local storage with a stable Supabase-compatible key');

  const remote = await client.from('inderaloka_state_snapshots')
    .select('owner_id,payload,revision,updated_at,client_id')
    .eq('owner_id', 'owner-1').maybeSingle();
  assert.equal(remote.error, null);
  assert.equal(remote.data.revision, 3);
  const restCall = calls.find(call => call.url.includes('/rest/v1/inderaloka_state_snapshots'));
  assert.ok(restCall.url.includes('owner_id=eq.owner-1'));
  assert.equal(restCall.headers.get('apikey'), 'sb_publishable_test');

  const saved = await client.rpc('save_inderaloka_state', { p_payload: { test: true }, p_expected_revision: 3, p_client_id: 'device-a' });
  assert.equal(saved.error, null);
  assert.equal(saved.data.status, 'saved');
  assert.ok(calls.some(call => call.url.endsWith('/rest/v1/rpc/save_inderaloka_state')));

  let subscribedStatus = null;
  const channel = client.channel('test-channel').on('postgres_changes', {
    event: '*', schema: 'public', table: 'inderaloka_state_snapshots', filter: 'owner_id=eq.owner-1'
  }, () => {}).subscribe(status => { subscribedStatus = status; });
  assert.equal(subscribedStatus, 'SUBSCRIBED');
  await client.removeChannel(channel);

  await client.auth.signOut();
  assert.equal(store.has('sb-example-project-auth-token'), false);
  assert.equal(authEvent, 'SIGNED_OUT');
  console.log(JSON.stringify({ status: 'passed', firstPartyClientChecks: 15, features: ['PKCE email OTP', 'session persistence', 'token API', 'PostgREST select', 'RPC save', 'revision polling channel', 'sign out'] }, null, 2));
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
