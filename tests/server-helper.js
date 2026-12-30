import {spawn} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = fileURLToPath(new URL('..', import.meta.url));

const getFreePort = () =>
  new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const {port} = probe.address();
      probe.close(() => resolve(port));
    });
  });

// Starts the real server with a throwaway database, so server/data.db is never touched.
export async function startServer({env = {}, nodeArgs = []} = {}) {
  const port = await getFreePort();
  const tempDir = mkdtempSync(join(tmpdir(), 'booking-app-test-'));
  const baseUrl = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, [...nodeArgs, 'server/index.js'], {
    cwd: projectRoot,
    env: {...process.env, ...env, PORT: String(port), DB_PATH: join(tempDir, 'test.db')},
    stdio: 'ignore',
  });

  const api = async (path, options = {}) => {
    const response = await fetch(`${baseUrl}${path}`, {
      headers: {'content-type': 'application/json'},
      signal: AbortSignal.timeout(2000),
      ...options,
    });
    return {status: response.status, body: await response.json()};
  };

  const stop = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      await new Promise((resolve) => {
        child.once('exit', resolve);
        child.kill();
      });
    }
    rmSync(tempDir, {recursive: true, force: true});
  };

  const deadline = Date.now() + 5000;
  while (Date.now() < deadline && child.exitCode === null && child.signalCode === null) {
    try {
      if ((await api('/api/health')).status === 200) return {api, stop};
    } catch {
      // The server may still be starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }

  await stop();
  throw new Error('Test server did not become healthy');
}
