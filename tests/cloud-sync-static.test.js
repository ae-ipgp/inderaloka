'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.resolve(__dirname, '..');

const cloud = fs.readFileSync(path.join(root, 'cloud-sync.js'), 'utf8');
const sql = fs.readFileSync(path.join(root, 'backend/supabase/inderaloka-cloud-sync.sql'), 'utf8');
const configApi = fs.readFileSync(path.join(root, 'api/config.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const serviceWorker = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
const localConfigExample = JSON.parse(fs.readFileSync(path.join(root, 'config.example.json'), 'utf8'));
const vercelIgnore = fs.readFileSync(path.join(root, '.vercelignore'), 'utf8');

assert.match(cloud, /signInWithOtp/);
assert.match(cloud, /postgres_changes/); // Application event contract implemented by the local polling adapter.
assert.match(cloud, /save_inderaloka_state/);
assert.match(cloud, /pendingConflict/);
assert.match(cloud, /remote-revision-regression/, 'unexpected remote revision rollback must not be silently accepted');
assert.match(cloud, /conflict-cloud/);
assert.match(cloud, /conflict-local/);
assert.match(cloud, /LOCAL_KEY = 'inderaloka-ds41'/, 'v4.1 local data key must be preserved');
assert.match(cloud, /delete payload\.ui/, 'device preferences must remain local');
assert.match(sql, /enable row level security/i);
assert.match(sql, /auth\.uid\(\)\s*\)\s*=\s*owner_id/i);
assert.match(sql, /security definer/i);
assert.match(sql, /set search_path = ''/i);
assert.match(sql, /p_expected_revision/);
assert.match(sql, /pg_advisory_xact_lock/);
assert.match(sql, /grant execute on function public\.save_inderaloka_state/i);
assert.doesNotMatch(sql, /supabase_realtime/, 'the 4.5.2 first-party adapter uses revision polling and does not require Realtime publication');
assert.match(configApi, /SUPABASE_URL/);
assert.match(configApi, /SUPABASE_PUBLISHABLE_KEY/);
assert.doesNotMatch(configApi, /process.env.SUPABASE_SERVICE_ROLE_KEY/);
assert.match(html, /supabase-client\.js/);
assert.doesNotMatch(html, /cdn\.jsdelivr\.net.*supabase|@supabase\/supabase-js@2/, 'Supabase browser code must be served first-party, not from a CDN');
assert.match(html, /cloud-sync\.js/);
assert.doesNotMatch(html, /src=\"config\.js\"/, 'local config must not create a missing-script request on Vercel');
assert.match(cloud, /fetch\('\/config\.local\.json'/, 'local JSON config fallback must be available');
assert.ok(localConfigExample.url.includes('YOUR-PROJECT-REF'));
assert.match(vercelIgnore, /config\.local\.json/, 'local project configuration must not be deployed');
assert.match(app, /window\.InderalokaCloud\.queueSave\(state\)/);
assert.match(app, /applyRemoteState/);
assert.match(serviceWorker, /url\.pathname\.startsWith\('\/api\/'\)/);
assert.match(serviceWorker, /\.\/supabase-client\.js/);

// Smoke-test the Vercel config function: it returns only client-safe connection settings.
const previous = { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY };
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_example';
const handler = require(path.join(root, 'api/config.js'));
const response = {
  headers: {},
  statusCode: 200,
  setHeader(name, value) { this.headers[name] = value; },
  status(code) { this.statusCode = code; return this; },
  json(value) { this.body = value; return this; }
};
handler({ method: 'GET' }, response);
assert.strictEqual(response.statusCode, 200);
assert.strictEqual(response.body.configured, true);
assert.strictEqual(response.body.anonKey, 'sb_publishable_example');
assert.ok(!Object.prototype.hasOwnProperty.call(response.body, 'service_role'));
if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url;
if (previous.key === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY; else process.env.SUPABASE_PUBLISHABLE_KEY = previous.key;

console.log(JSON.stringify({ status: 'passed', cloudChecks: 29, securityChecks: 8, configApi: 'passed' }, null, 2));
