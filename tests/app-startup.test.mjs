import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { Script, runInNewContext } from 'node:vm';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const html = readFileSync(new URL('index.html', root), 'utf8');

test('HTML fingerprints match shipped files and classic scripts have compatible declarations', () => {
  execFileSync(process.execPath, ['scripts/version-assets.mjs', '--check'], { cwd: root });
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  const source = scripts.map(([, attrs, body]) => {
    const path = attrs.match(/src="(assets\/[^"?]+)/)?.[1];
    return path ? readFileSync(new URL(path, root), 'utf8') : body;
  });
  source.forEach(script => new Script(script));
  new Script(source.join('\n;\n'));
  for (const [first, second] of [
    ['dictionary-unified.js', 'resource-catalog.js'],
    ['resource-catalog.js', 'resource-details.js'],
    ['resource-details.js', 'resource-editor.js'],
    ['task-history.js', 'idea-tasks.js'],
    ['task-deadline.js', 'idea-meetings.js'],
    ['idea-meetings.js', 'app-ready-script'],
    ['seasonal-map.js', 'app-ready-script']
  ]) {
    assert.ok(html.indexOf(first) >= 0);
    assert.ok(html.indexOf(first) < html.indexOf(second), `${first} before ${second}`);
  }
});

test('missing catalog script blocks initial routing and displays the actual failing file', () => {
  const listeners = new Map(), calls = [];
  class Element {
    constructor(tag) { this.tag = tag; this.children = []; }
    matches() { return this.tag === 'script'; }
    setAttribute() {}
    append(child) { this.children.push(child); }
    querySelector(tag) { return this[tag] ||= new Element(tag); }
  }
  const window = {
    addEventListener: (name, callback) => listeners.set(name, callback),
    removeEventListener: name => listeners.delete(name)
  };
  const location = new URL('https://example.test/repositorio/#resources/mower-001');
  const body = new Element('body');
  const document = {
    addEventListener: window.addEventListener,
    documentElement: { classList: { add: value => calls.push(value), remove: value => calls.push(value) } },
    createElement: tag => new Element(tag),
    body
  };
  const context = {
    window, location, document, URL, Element, ErrorEvent: class {},
    routeFromLocation: () => calls.push('route'),
    followWorkspaceTaskLink: () => calls.push('task'),
    requestAnimationFrame: callback => callback()
  };
  for (const id of ['app-asset-monitor', 'app-ready-script']) {
    const source = html.match(new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`))[1];
    runInNewContext(source, context);
  }
  const script = new Element('script');
  script.src = new URL('assets/workspace/resource-catalog.js?v=test', location.href).href;
  listeners.get('error')({ target: script });
  listeners.get('DOMContentLoaded')();
  assert.deepEqual(calls, ['app-load-failed', 'app-booting']);
  assert.equal(body.children[0].querySelector('ul').children[0].textContent, 'workspace/resource-catalog.js');
});
