import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export function supportedNode(version = process.versions.node) {
  const [major, minor] = version.split('.').map(Number);
  return major > 22 || (major === 22 && minor >= 12);
}

export function findUv({ env = process.env, run = spawnSync, exists = existsSync, list = readdirSync, home = homedir() } = {}) {
  const candidates = ['uv', join(home, '.local', 'bin', process.platform === 'win32' ? 'uv.exe' : 'uv')];
  if (env.LOCALAPPDATA) {
    const winget = join(env.LOCALAPPDATA, 'Microsoft', 'WinGet');
    candidates.push(join(winget, 'Links', 'uv.exe'));
    const packages = join(winget, 'Packages');
    try {
      for (const name of list(packages)) {
        if (name.startsWith('astral-sh.uv_')) candidates.push(join(packages, name, 'uv.exe'));
      }
    } catch { /* WinGet is optional. */ }
  }
  for (const command of candidates) {
    if (command !== 'uv' && !exists(command)) continue;
    const result = run(command, ['--version'], { stdio: 'ignore', windowsHide: true, timeout: 10000 });
    if (result.status === 0) return command;
  }
  return null;
}

export function projectPython(root) {
  return join(root, '.venv', process.platform === 'win32' ? 'Scripts' : 'bin', process.platform === 'win32' ? 'python.exe' : 'python');
}

export function pythonReady(python, run = spawnSync) {
  return run(python, ['-B', '-c', 'import sys; import fastapi, uvicorn, google.genai, pydantic, httpx; assert sys.version_info >= (3, 12)'],
    { stdio: 'ignore', windowsHide: true, timeout: 15000 }).status === 0;
}

export function frontendNeedsInstall(frontend) {
  if (!existsSync(join(frontend, 'node_modules', 'vite', 'bin', 'vite.js'))) return true;
  try {
    const manifest = JSON.parse(readFileSync(join(frontend, 'package.json'), 'utf8'));
    const locked = JSON.parse(readFileSync(join(frontend, 'package-lock.json'), 'utf8')).packages;
    const installed = JSON.parse(readFileSync(join(frontend, 'node_modules', '.package-lock.json'), 'utf8')).packages;
    for (const kind of ['dependencies', 'devDependencies']) {
      const wanted = manifest[kind] || {};
      const recorded = locked[''][kind] || {};
      if (Object.keys(wanted).length !== Object.keys(recorded).length
        || Object.entries(wanted).some(([name, version]) => recorded[name] !== version)) return true;
    }
    return Object.entries(locked).some(([name, dependency]) => {
      if (!name) return false;
      const actual = installed[name];
      if (!actual) return !dependency.optional;
      return dependency.version !== actual.version || dependency.integrity !== actual.integrity;
    });
  } catch { return true; }
}

export function npmCli(env = process.env) {
  const candidates = [env.npm_execpath, join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')];
  const cli = candidates.find((path) => path && existsSync(path));
  if (!cli) throw new Error('npm was not found. Install Node.js with npm, then run npm start.');
  return cli;
}

export function backendEnvironment(hasEnvFile, env = process.env, demo = false) {
  const result = { ...env };
  if (demo || (!hasEnvFile && !env.TUTOR_MODE && !env.GEMINI_API_KEY)) result.TUTOR_MODE = 'scripted';
  return result;
}
