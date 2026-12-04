import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const frontend = join(root, 'frontend');
const vite = join(frontend, 'node_modules', 'vite', 'bin', 'vite.js');
const windows = process.platform === 'win32';
const children = new Set();
let stopping = false;

function stop(exitCode = 0) {
  if (stopping) return;
  stopping = true;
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

function launch(name, command, args, cwd) {
  const child = spawn(command, args, {
    cwd, stdio: 'inherit', detached: !windows, windowsHide: true,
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

async function checkPort(port) {
  await new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', () => reject(new Error(
      `Port ${port} is unavailable. Stop the existing server, then run npm run dev again.`,
    )));
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}

async function main() {
  if (!existsSync(vite)) {
    throw new Error('Install frontend dependencies first: npm.cmd --prefix frontend ci');
  }
  await checkPort(8000);
  await checkPort(5173);
  if (stopping) return;

  const backendArgs = ['run'];
  if (existsSync(join(root, '.env'))) backendArgs.push('--env-file', '.env');
  backendArgs.push(
    'uvicorn', 'backend.app:app', '--reload', '--reload-dir', 'backend',
    '--host', '127.0.0.1', '--port', '8000',
  );

  console.log('Starting the Socratic Tutor frontend and backend.');
  console.log('Open http://127.0.0.1:5173 | API docs: http://127.0.0.1:8000/docs');
  console.log('Press Ctrl+C to stop both servers.');
  launch('Backend', 'uv', backendArgs, root);
  if (!stopping) launch('Frontend', process.execPath, [vite, '--host', '127.0.0.1'], frontend);
}

main().catch((error) => {
  console.error(error.message);
  stop(1);
});
