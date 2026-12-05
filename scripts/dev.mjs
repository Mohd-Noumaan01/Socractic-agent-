import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { backendEnvironment, findUv, frontendNeedsInstall, npmCli, projectPython, pythonReady, supportedNode } from './startup.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const frontend = join(root, 'frontend');
const vite = join(frontend, 'node_modules', 'vite', 'bin', 'vite.js');
const windows = process.platform === 'win32';
const children = new Set();
const startup = new AbortController();
let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  startup.abort();
  process.exitCode = exitCode;
  for (const child of children) {
    if (!child.pid) continue;
    if (windows) {
      // Include reload workers so the backend cannot remain on port 8000.
      spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
        stdio: 'ignore', windowsHide: true,
      });
    } else {
      try { process.kill(-child.pid, 'SIGTERM'); } catch (error) {
        if (error.code !== 'ESRCH') console.error(error.message);
      }
    }
  }
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
if (windows) process.on('SIGBREAK', () => stop());

function launch(name, command, args, cwd, env = process.env) {
  const child = spawn(command, args, {
    cwd, env, stdio: 'inherit', detached: !windows, windowsHide: true,
  });
  children.add(child);
  child.on('error', (error) => {
    console.error(`${name} could not start: ${error.message}`);
    if (command === 'uv') console.error('Install uv and make sure it is on PATH.');
    stop(1);
  });
  child.on('exit', (code, signal) => {
    children.delete(child);
    if (!stopping) {
      console.error(`${name} stopped (${signal ?? code}). Stopping the other server.`);
      stop(code || 1);
    }
  });
}

async function prepare(name, command, args, cwd) {
  console.log(name);
  await new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd, stdio: 'inherit', detached: !windows, windowsHide: true });
    children.add(child);
    child.once('error', (error) => {
      children.delete(child);
      reject(new Error(`${name} could not run: ${error.message}`));
    });
    child.once('exit', (code) => {
      children.delete(child);
      if (stopping) resolve();
      else if (code === 0) resolve();
      else reject(new Error(`${name} failed. Fix the error above, then run npm start again.`));
    });
  });
}

async function checkPort(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => reject(new Error(
      `Port ${port} is unavailable. Stop the existing server, then run npm run dev again.`,
    )));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}

async function waitForBackend() {
  const deadline = AbortSignal.any([startup.signal, AbortSignal.timeout(30_000)]);
  while (!deadline.aborted) {
    try {
      const response = await fetch('http://127.0.0.1:8000/health', {
        signal: AbortSignal.any([deadline, AbortSignal.timeout(1000)]),
      });
      const health = response.ok ? await response.json() : null;
      if (health?.status === 'ok') return true;
    } catch {
      // A refused connection is expected while Uvicorn is starting.
    }
    await delay(250, undefined, { signal: deadline }).catch(() => {});
  }
  if (stopping) return false;
  throw new Error('The Python tutor did not start within 30 seconds. Check the backend output above, then run npm start again.');
}

async function main() {
  if (!supportedNode()) throw new Error('Use Node.js 22.12 or newer, then run npm start.');
  if (process.argv.slice(2).some((arg) => arg !== '--scripted')) throw new Error('Supported option: npm start -- --scripted');
  await checkPort(8000);
  await checkPort(5173);
  if (stopping) return;

  const uv = findUv();
  if (uv) await prepare('Checking Python dependencies...', uv, ['sync', '--locked'], root);
  if (stopping) return;
  const python = projectPython(root);
  if (!existsSync(python) || !pythonReady(python)) {
    if (uv) throw new Error('The Python environment could not load the required packages. Run uv sync --locked, check its errors, then try npm start again.');
    throw new Error('Python setup is incomplete. Install uv, reopen the terminal, and run npm start. On Windows: winget install --id=astral-sh.uv -e');
  }
  if (!uv) console.log('Using the existing Python environment. Install uv to keep Python dependencies synced after updates.');
  if (frontendNeedsInstall(frontend)) {
    await prepare('Preparing frontend dependencies...', process.execPath,
      [npmCli(), '--prefix', frontend, 'ci', '--no-audit', '--no-fund'], root);
  }
  if (stopping) return;

  const hasEnv = existsSync(join(root, '.env'));
  const env = backendEnvironment(hasEnv, process.env, process.argv.includes('--scripted'));
  const backendArgs = ['-B', '-m', 'uvicorn'];
  if (hasEnv) backendArgs.push('--env-file', '.env');
  backendArgs.push(
    'backend.app:app', '--reload', '--reload-dir', 'backend',
    '--host', '127.0.0.1', '--port', '8000',
  );

  console.log('Starting the Python tutor...');
  console.log('Press Ctrl+C to stop both servers.');
  if (!hasEnv && env.TUTOR_MODE === 'scripted') console.log('No root .env found; starting scripted practice. Use .env.example to configure Gemini when ready.');
  launch('Backend', python, backendArgs, root, env);
  if (!(await waitForBackend()) || stopping) return;
  launch('Frontend', process.execPath, [vite, '--host', '127.0.0.1'], frontend);
  console.log('Open http://127.0.0.1:5173 | API docs: http://127.0.0.1:8000/docs');
}

main().catch((error) => {
  console.error(error.message);
  stop(1);
});
