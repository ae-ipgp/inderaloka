const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const seed = require('../data/seed-data.js');
const core = require('../core.js');

const listeners = {};
const nodes = new Map();
function makeNode() {
  return {
    innerHTML: '', textContent: '', value: '', dataset: {}, hidden: false,
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, focus() {}, setSelectionRange() {},
    append() {}, remove() {}, click() {},
  };
}
const document = {
  body: makeNode(),
  querySelector(selector) {
    if (!nodes.has(selector)) nodes.set(selector, makeNode());
    return nodes.get(selector);
  },
  addEventListener(name, callback) { listeners[name] = callback; },
  createElement() { return makeNode(); },
};
const storage = new Map();
const localStorage = {
  getItem(key) { return storage.has(key) ? storage.get(key) : null; },
  setItem(key, value) { storage.set(key, String(value)); },
  removeItem(key) { storage.delete(key); },
};
const context = {
  window: { InderalokaCore: core, InderalokaSeed: seed },
  document, localStorage, navigator: {}, location: { protocol: 'http:' },
  console, Intl, Date, Math, JSON, Object, Array, String, Number, Boolean,
  RegExp, Error, Promise, Set, Map, FormData: class {}, Blob: class {}, URL,
  setTimeout, clearTimeout, confirm: () => true,
};
vm.runInNewContext(fs.readFileSync(require.resolve('../app.js'), 'utf8'), context, { filename: 'app.js' });

const pages = [
  'dashboard','national','geography','royal-house','royal-court','secretariat','honours',
  'government','ministries','administration','constitution','parliament','judiciary','elections',
  'treasury','economy','diplomacy','security','scenarios','calendar','gazette','archives',
  'characters','cms','settings'
];
for (const page of pages) {
  listeners.click({ target: { closest(selector) { return selector === '[data-page]' ? { dataset: { page } } : null; } } });
  const html = nodes.get('#pageContent').innerHTML;
  assert.ok(typeof html === 'string' && html.length > 100, `page ${page} rendered output`);
  assert.ok(!html.includes('undefined'), `page ${page} should not contain undefined`);
}
console.log(JSON.stringify({ status: 'passed', renderedModules: pages.length }, null, 2));
