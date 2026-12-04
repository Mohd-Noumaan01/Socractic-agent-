import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { backendEnvironment, findUv, frontendNeedsInstall, pythonReady, supportedNode } from '../startup.mjs';

test('supported Node versions match the launcher requirement', () => {
  assert.equal(supportedNode('22.11.0'), false);
  assert.equal(supportedNode('22.12.0'), true);
  assert.equal(supportedNode('24.0.0'), true);
  assert.equal(supportedNode('18.20.0'), false);
});

test('uv on PATH is preferred', () => {
  assert.equal(findUv({ env: {}, home: '/unused', list: () => [], exists: () => false,
    run: (command) => ({ status: command === 'uv' ? 0 : 1 }) }), 'uv');
});

test('WinGet installation is discovered when PATH has not refreshed', () => {
  const found = findUv({ env: { LOCALAPPDATA: '/user/appdata' }, home: '/unused',
    list: () => ['unrelated', 'astral-sh.uv_package'], exists: () => true,
    run: (command) => ({ status: command.includes('astral-sh.uv_package') ? 0 : 1 }) });
  assert.ok(found.includes('astral-sh.uv_package'));
});

test('missing uv is a controlled fallback rather than a failed process', () => {
  assert.equal(findUv({ env: {}, home: '/unused', list: () => [], exists: () => false,
    run: () => ({ status: null }) }), null);
});

test('existing live configuration is preserved without exposing or changing credentials', () => {
  const env = { GEMINI_API_KEY: 'fake-key', TUTOR_MODE: 'live', OTHER: 'value' };
  assert.deepEqual(backendEnvironment(true, env), env);
  assert.notEqual(backendEnvironment(true, env), env);
  assert.equal(backendEnvironment(true, env, true).TUTOR_MODE, 'scripted');
  assert.equal(env.TUTOR_MODE, 'live');
});

test('fresh clones can run a scripted demo, while explicit environment choices are respected', () => {
  assert.equal(backendEnvironment(false, {}).TUTOR_MODE, 'scripted');
  assert.equal(backendEnvironment(false, { TUTOR_MODE: 'live' }).TUTOR_MODE, 'live');
  assert.equal(backendEnvironment(false, { GEMINI_API_KEY: 'fake-key' }).TUTOR_MODE, undefined);
  assert.equal(backendEnvironment(true, {}).TUTOR_MODE, undefined);
});

test('Python readiness checks required imports without making model requests', () => {
  let command;
  assert.equal(pythonReady('/python', (executable, args) => {
    command = args.join(' ');
    assert.equal(executable, '/python');
    return { status: 0 };
  }), true);
  assert.ok(command.includes('import fastapi'));
  assert.ok(!command.includes('generate_content'));
  assert.equal(pythonReady('/python', () => ({ status: 1 })), false);
});

test('frontend setup detects absent, stale, and matching installations', () => {
  const root = mkdtempSync(join(tmpdir(), 'socratic-startup-'));
  try {
    assert.equal(frontendNeedsInstall(root), true);
    mkdirSync(join(root, 'node_modules', 'vite', 'bin'), { recursive: true });
    writeFileSync(join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '');
    const manifest = { dependencies: { react: '^19.0.0' }, devDependencies: { vite: '^8.0.0' } };
    const packages = { '': manifest, 'node_modules/react': { version: '19.0.0', integrity: 'hash1' },
      'node_modules/vite': { version: '8.0.0', integrity: 'hash2' },
      'node_modules/optional-other-platform': { version: '1.0.0', optional: true } };
    writeFileSync(join(root, 'package.json'), JSON.stringify(manifest));
    writeFileSync(join(root, 'package-lock.json'), JSON.stringify({ packages }));
    assert.equal(frontendNeedsInstall(root), true);
    const installed = { ...packages };
    delete installed[''];
    delete installed['node_modules/optional-other-platform'];
    writeFileSync(join(root, 'node_modules', '.package-lock.json'), JSON.stringify({ packages: installed }));
    assert.equal(frontendNeedsInstall(root), false);
    installed['node_modules/react'] = { version: '18.0.0', integrity: 'old-hash' };
    writeFileSync(join(root, 'node_modules', '.package-lock.json'), JSON.stringify({ packages: installed }));
    assert.equal(frontendNeedsInstall(root), true);
    writeFileSync(join(root, 'node_modules', '.package-lock.json'), 'broken-json');
    assert.equal(frontendNeedsInstall(root), true);
  } finally {
    assert.equal(dirname(resolve(root)), resolve(tmpdir()));
    assert.ok(basename(root).startsWith('socratic-startup-'));
    rmSync(root, { recursive: true });
  }
});
