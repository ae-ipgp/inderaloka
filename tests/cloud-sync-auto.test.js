
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.resolve(__dirname, '..');
const cloud = fs.readFileSync(path.join(root, 'cloud-sync.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'assets/styles.css'), 'utf8');
const guide = fs.readFileSync(path.join(root, 'docs/USER-GUIDE.md'), 'utf8');

assert.match(cloud, /function queueSave\(state\)/, 'all state saves should enter the auto-sync queue');
assert.match(cloud, /pushTimer = setTimeout\(flushAutoSave, 900\)/, 'auto-sync should debounce rapid edits');
assert.match(cloud, /function flushAutoSave\(\)/, 'queued edits should upload automatically');
assert.match(cloud, /function scheduleAutoRetry\(reconcile = false\)/, 'transient cloud failures should retry automatically');
assert.match(cloud, /if \(reconcile\) reconcileAutomatically\('online'\)/, 'failed background pulls should retry a remote reconciliation, not only a local push');
assert.match(cloud, /retryDelayMs = Math\.min\(30000, retryDelayMs \* 2\)/, 'retry should use capped exponential backoff');
assert.match(cloud, /window\.addEventListener\('online'/, 'pending changes should reconcile when the network returns');
assert.match(cloud, /window\.addEventListener\('offline'/, 'offline state should be reflected in the UI');
assert.match(cloud, /window\.addEventListener\('focus'/, 'foregrounding should reconcile possible missed realtime updates');
assert.match(cloud, /document\.addEventListener\('visibilitychange'/, 'visible tabs should reconcile missed changes');
assert.match(cloud, /pendingConflict\s*\)\s*return/, 'automatic uploads must stop during explicit conflicts');
assert.match(cloud, /badge\.dataset\.state = status/, 'sync state should be exposed to the UI');
assert.match(cloud, /let statusSnapshot = \{ label:/, 'status should persist when Settings is re-rendered');
assert.match(cloud, /statusBadge\.textContent = statusSnapshot\.label/, 'Settings should restore the current sync status when opened');
assert.match(cloud, /status === 'conflict'.*Dijeda/s, 'automatic syncing should be reported as paused during a conflict');
assert.match(cloud, /status === 'offline'.*Menunggu Internet/s, 'offline state should explain that local data is retained');
assert.match(cloud, /autoSync: Boolean\(user && bootstrapped\)/, 'cloud status should report active automatic sync');
assert.match(cloud, /syncNow\(\{ manual: true \}\)/, 'manual sync is a fallback action');
assert.match(app, /window\.InderalokaCloud\.queueSave\(state\)/, 'the application save path should invoke the cloud queue');
assert.match(html, /id="cloudQuickStatus"/, 'a persistent global sync indicator should be present');
assert.match(css, /cloud-quick-status\[data-state="offline"\]/, 'the status indicator should visually distinguish offline state');
assert.match(guide, /uploaded automatically after a short quiet period/i, 'the guide should describe automatic uploads');
assert.match(guide, /Segerakkan sekarang · Manual/, 'the guide should identify the manual fallback');

console.log(JSON.stringify({ status: 'passed', autoSyncChecks: 23 }, null, 2));
