// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { exec, spawn, type ChildProcess } from 'child_process';
import { app } from 'electron';
import log from 'electron-log';
import fs from 'fs';
import * as http from 'http';
import * as net from 'net';
import path from 'path';
import { promisify } from 'util';
import { ensureGtmBrowserHost } from './gtmBrowser';
import { stoppedError } from './services/reasons';
import { dataHome } from './utils/dataHome';
import { maskProxyUrl, readGlobalEnvKey } from './utils/envUtil';
import {
  findNodejsWheelBinPath,
  findNodejsWheelNpmPath,
  getBackendPath,
  getBinaryPath,
  getCachePath,
  getUvEnv,
  getVenvPath,
  getVenvPythonPath,
  killProcessByName,
} from './utils/process';

const execAsync = promisify(exec);

// Local-first: the platform server from `server/` (see server/README_EN.md).
const DEFAULT_SERVER_URL = 'http://localhost:3001';
// Starts after the backend process is spawned; uv/Python dependency repair runs before this.
const BACKEND_READY_TIMEOUT_MS = 5 * 60 * 1000;
const BACKEND_HEALTH_CHECK_INTERVAL_MS = 1000;
const BACKEND_HEALTH_REQUEST_TIMEOUT_MS = 1000;
const BACKEND_INITIAL_HEALTH_DELAY_MS = 2000;

function readEnvValue(filePath: string, key: string): string | undefined {
  try {
    if (!fs.existsSync(filePath)) return undefined;
    const content = fs.readFileSync(filePath, 'utf-8');
    const lines = content.split(/\r?\n/);
    const line = lines.find((l) => {
      let trimmed = l.trim();
      if (!trimmed || trimmed.startsWith('#')) return false;
      // Handle lines with 'export' prefix (e.g. export SERVER_URL=value)
      if (trimmed.startsWith('export ')) {
        trimmed = trimmed.slice(7).trim();
      }
      return trimmed.startsWith(`${key}=`);
    });
    if (!line) return undefined;
    let raw = line.trim();
    // Strip 'export ' prefix before extracting value
    if (raw.startsWith('export ')) {
      raw = raw.slice(7).trim();
    }
    let value = raw.slice(key.length + 1).trim();
    // Strip surrounding quotes (single or double)
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    return value;
  } catch (error) {
    log.warn(`Failed to read ${key} from ${filePath}:`, error);
    return undefined;
  }
}

function buildLocalServerUrl(proxyUrl: string | undefined): string | undefined {
  if (!proxyUrl) return undefined;
  const trimmed = proxyUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return undefined;
  // Keep SERVER_URL as host/base only; API version belongs to concrete endpoints.
  return trimmed.replace(/\/api\/v[12]$/i, '');
}

/** The person's proxy, and the browser that GTM research opens pages in. */
export async function brainNetworkEnvironment(): Promise<
  Record<string, string>
> {
  const proxyUrl = readGlobalEnvKey('HTTP_PROXY');
  const environment: Record<string, string> = proxyUrl
    ? {
        HTTP_PROXY: proxyUrl,
        HTTPS_PROXY: proxyUrl,
        http_proxy: proxyUrl,
        https_proxy: proxyUrl,
        // Opt-in proxy for GTM research page fetches; the Brain ignores
        // inherited proxy variables for those.
        NORTHGTM_GTM_FETCH_PROXY: proxyUrl,
      }
    : {};
  if (proxyUrl) {
    log.info(
      `[BACKEND] Proxy configured for backend: ${maskProxyUrl(proxyUrl)}`
    );
  }
  // GTM runs get the `browser` capability only when the Brain has these.
  try {
    const gtmBrowser = await ensureGtmBrowserHost(proxyUrl);
    environment.NORTHGTM_GTM_BROWSER_URL = gtmBrowser.url;
    environment.NORTHGTM_GTM_BROWSER_TOKEN = gtmBrowser.token;
  } catch (error) {
    log.error('[BACKEND] GTM browser host did not start', error);
  }
  return environment;
}

/** Starts the source version's Brain and resolves once it answers. */
export async function startBackend(
  setPort: (port: number) => void,
  extraEnv: Record<string, string>,
  onSpawn: (child: ChildProcess) => void
): Promise<ChildProcess> {
  console.log('start fastapi');
  const uv_path = await getBinaryPath('uv');
  const backendPath = getBackendPath();
  const userData = app.getPath('userData');
  const currentVersion = app.getVersion();
  const venvPath = getVenvPath(currentVersion);
  console.log('userData', userData);
  console.log('Using venv path:', venvPath);
  // Try to find an available port, with aggressive cleanup if needed
  let port: number;
  const portFile = path.join(userData, 'port.txt');
  if (fs.existsSync(portFile)) {
    port = parseInt(fs.readFileSync(portFile, 'utf-8'));
    log.info(`Found port from file: ${port}`);
    await killProcessOnPort(port);
  }
  try {
    port = await findAvailablePort(5001);
    fs.writeFileSync(portFile, port.toString());
    log.info(`Found available port: ${port}`);
  } catch (error) {
    log.error('Failed to find available port, attempting cleanup...', error);

    // Last resort: try to kill all processes in the range
    for (let p = 5001; p <= 5050; p++) {
      await killProcessOnPort(p);
    }

    // Try once more
    port = await findAvailablePort(5001);
  }

  setPort(port);

  const npmCacheDir = path.join(venvPath, '.npm-cache');
  if (!fs.existsSync(npmCacheDir)) {
    fs.mkdirSync(npmCacheDir, { recursive: true });
  }

  const uvEnv = getUvEnv(currentVersion);
  const globalEnvPath = path.join(dataHome(), '.northgtm', '.env');

  const envProxyEnabled = process.env.VITE_USE_LOCAL_PROXY === 'true';
  const envProxyUrl = process.env.VITE_PROXY_URL;
  let resolvedServerUrl: string | undefined;
  let resolvedSource = 'default';

  if (envProxyEnabled) {
    resolvedServerUrl = buildLocalServerUrl(envProxyUrl);
    if (resolvedServerUrl) {
      resolvedSource = 'process.env VITE_*';
    } else {
      log.warn(
        'VITE_USE_LOCAL_PROXY is true but VITE_PROXY_URL is empty or invalid, ignoring'
      );
    }
  }

  const devEnvPath = path.join(app.getAppPath(), '.env.development');
  if (!resolvedServerUrl && fs.existsSync(devEnvPath)) {
    const devProxyEnabled =
      readEnvValue(devEnvPath, 'VITE_USE_LOCAL_PROXY') === 'true';
    const devProxyUrl = readEnvValue(devEnvPath, 'VITE_PROXY_URL');
    if (devProxyEnabled) {
      resolvedServerUrl = buildLocalServerUrl(devProxyUrl);
      if (resolvedServerUrl) {
        resolvedSource = `dev env file (${devEnvPath})`;
      } else {
        log.warn(
          `VITE_USE_LOCAL_PROXY is true in ${devEnvPath} but VITE_PROXY_URL is empty or invalid, ignoring`
        );
      }
    }
  }

  // In dev mode, also check .env.development for SERVER_URL
  if (!resolvedServerUrl && fs.existsSync(devEnvPath)) {
    const devFileServerUrl = readEnvValue(devEnvPath, 'SERVER_URL');
    if (devFileServerUrl) {
      resolvedServerUrl = devFileServerUrl;
      resolvedSource = `dev env file SERVER_URL (${devEnvPath})`;
    }
  }

  if (!resolvedServerUrl && process.env.SERVER_URL) {
    resolvedServerUrl = process.env.SERVER_URL;
    resolvedSource = 'process.env SERVER_URL';
  }

  if (!resolvedServerUrl) {
    const serverUrlFromFile = readEnvValue(globalEnvPath, 'SERVER_URL');
    if (serverUrlFromFile) {
      resolvedServerUrl = serverUrlFromFile;
      resolvedSource = `global env file (${globalEnvPath})`;
    }
  }

  const serverUrl = resolvedServerUrl || DEFAULT_SERVER_URL;
  log.info(
    `Backend SERVER_URL resolved to: ${serverUrl} (source: ${resolvedSource})`
  );

  // Add nodejs-wheel paths for browser toolkit (needs npm, npx, and node)
  const npmWrapperDir = findNodejsWheelNpmPath(venvPath);
  const nodejsWheelBin = findNodejsWheelBinPath(venvPath);
  const pathEnv = process.env.PATH || '';
  const pathParts: string[] = [];
  if (npmWrapperDir) pathParts.push(npmWrapperDir);
  if (nodejsWheelBin && nodejsWheelBin !== npmWrapperDir) {
    pathParts.push(nodejsWheelBin);
  }
  const updatedPath =
    pathParts.length > 0
      ? pathParts.join(path.delimiter) + path.delimiter + pathEnv
      : pathEnv;

  const env = {
    ...process.env,
    ...uvEnv,
    SERVER_URL: serverUrl,
    NORTHGTM_RUNTIME: 'electron',
    PYTHONIOENCODING: 'utf-8',
    PYTHONUNBUFFERED: '1',
    npm_config_cache: npmCacheDir,
    PATH: updatedPath,
    ...extraEnv,
  };

  const displayFilteredLogs = (data: String) => {
    if (!data) return;
    const msg = data.toString().trimEnd();

    if (
      msg.toLowerCase().includes('error') ||
      msg.toLowerCase().includes('traceback')
    ) {
      log.error(`BACKEND: ${msg}`);
    } else if (msg.toLowerCase().includes('warn')) {
      // Skip warnings
    } else if (msg.includes('DEBUG')) {
      log.debug(`BACKEND: ${msg}`);
    } else {
      log.info(`BACKEND: ${msg}`);
    }
  };

  const pythonPath = getVenvPythonPath(venvPath);
  // Use venv's python directly when venv exists (avoids uv run hang in some terminals/Electron spawn).
  const venvExists = fs.existsSync(path.join(venvPath, 'pyvenv.cfg'));
  const useDirectPython = venvExists;

  return new Promise(async (resolve, reject) => {
    const spawnCmd = useDirectPython
      ? `${pythonPath} -m uvicorn main:api --port ${port} --loop asyncio`
      : `${uv_path} run python -m uvicorn main:api --port ${port} --loop asyncio`;
    log.info(`Spawning backend process: ${spawnCmd}`);
    log.info(`Backend working directory: ${backendPath}`);

    try {
      const pythonTestCmd = useDirectPython
        ? `"${pythonPath}" -c "print('Python OK')"`
        : `"${uv_path}" run python -c "print('Python OK')"`;
      const { stdout: pythonTest } = await execAsync(pythonTestCmd, {
        cwd: backendPath,
        env: env,
      });
      log.info(`Python test output: ${pythonTest.trim()}`);
    } catch (testErr: any) {
      log.warn(`Pre-flight check failed, attempting repair: ${testErr}`);

      try {
        // Attempt to repair the environment
        log.info('Attempting to repair environment...');

        // Cleanup stale processes and locks
        log.info('Cleaning up stale processes and locks...');
        await killProcessByName('uv');
        await killProcessByName('python');

        // Try to remove the lock file explicitly if it exists
        try {
          const lockFile = path.join(getCachePath('uv_python'), '.lock');
          if (fs.existsSync(lockFile)) {
            fs.unlinkSync(lockFile);
          }
        } catch (e) {
          log.warn(`Failed to remove lock file: ${e}`);
        }

        // Cleanup corrupted python cache
        try {
          const pythonCacheDir = getCachePath('uv_python');
          log.info(
            `Removing potentially corrupted Python cache: ${pythonCacheDir}`
          );
          fs.rmSync(pythonCacheDir, { recursive: true, force: true });
        } catch (e) {
          log.warn(`Failed to remove Python cache: ${e}`);
        }

        // Cleanup corrupted venv (pyvenv.cfg may reference non-existent Python version)
        try {
          if (fs.existsSync(venvPath)) {
            log.info(`Removing potentially corrupted venv: ${venvPath}`);
            fs.rmSync(venvPath, { recursive: true, force: true });
          }
        } catch (e) {
          log.warn(`Failed to remove venv: ${e}`);
        }

        // Use proxy if in China (simple check based on timezone)
        // Add official PyPI as fallback for packages not available on mirror
        const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const proxyArgs =
          timezone === 'Asia/Shanghai'
            ? [
                '--default-index',
                'https://mirrors.aliyun.com/pypi/simple/',
                '--index',
                'https://pypi.org/simple/',
              ]
            : [];

        // Step 1: Ensure Python is installed (fixes corrupted/missing Python)
        log.info('Step 1: Ensuring Python is installed...');
        await execAsync(`${uv_path} python install 3.11`, {
          cwd: backendPath,
          env: env,
        });

        // Step 2: Sync dependencies
        log.info('Step 2: Syncing dependencies...');
        const syncArgs = ['sync', '--no-dev', ...proxyArgs];
        await execAsync(`${uv_path} ${syncArgs.join(' ')}`, {
          cwd: backendPath,
          env: env,
        });

        // Retry the check
        const retryTestCmd = useDirectPython
          ? `"${pythonPath}" -c "print('Python OK')"`
          : `"${uv_path}" run python -c "print('Python OK')"`;
        const { stdout: pythonTest } = await execAsync(retryTestCmd, {
          cwd: backendPath,
          env: env,
        });
        log.info(`Python test output after repair: ${pythonTest.trim()}`);
      } catch (repairErr) {
        log.error(`Repair failed: ${repairErr}`);
        reject(
          new Error(
            `Backend environment check failed: ${testErr}\nRepair failed: ${repairErr}`
          )
        );
        return;
      }
    }

    const node_process = useDirectPython
      ? spawn(
          pythonPath,
          [
            '-m',
            'uvicorn',
            'main:api',
            '--port',
            port.toString(),
            '--loop',
            'asyncio',
          ],
          {
            cwd: backendPath,
            env: env,
            detached: process.platform !== 'win32',
            stdio: ['ignore', 'ignore', 'pipe'],
          }
        )
      : spawn(
          uv_path,
          [
            'run',
            'python',
            '-m',
            'uvicorn',
            'main:api',
            '--port',
            port.toString(),
            '--loop',
            'asyncio',
          ],
          {
            cwd: backendPath,
            env: env,
            detached: process.platform !== 'win32',
            stdio: ['ignore', 'ignore', 'pipe'],
          }
        );

    // NOTE: Do NOT use unref() - we need to maintain the process reference
    // to properly capture stdout/stderr and manage the process lifecycle

    onSpawn(node_process);
    log.info(`Backend process spawned with PID: ${node_process.pid}`);

    setTimeout(() => {
      if (node_process.killed) {
        log.error('Backend process was killed immediately after spawn');
      } else if (!node_process.pid) {
        log.error('Backend process has no PID');
      } else {
        log.info(
          `Backend process still running after 1s with PID ${node_process.pid}`
        );
      }
    }, 1000);

    let started = false;
    let healthCheckInterval: NodeJS.Timeout | null = null;

    const startTimeout = setTimeout(() => {
      if (!started) {
        started = true;
        if (healthCheckInterval) clearInterval(healthCheckInterval);
        killBackendProcess(node_process);
        reject(
          new Error(
            `Backend failed to start within ${Math.round(
              BACKEND_READY_TIMEOUT_MS / 1000
            )} seconds`
          )
        );
      }
    }, BACKEND_READY_TIMEOUT_MS);

    const initialDelay = setTimeout(() => {
      if (!started) {
        log.info('Starting backend health check polling...');
        pollHealthEndpoint();
      }
    }, BACKEND_INITIAL_HEALTH_DELAY_MS);

    const killBackendProcess = (proc: any) => {
      if (!proc || !proc.pid) return;

      log.info(`Killing backend process ${proc.pid} and its children...`);
      try {
        if (process.platform === 'win32') {
          spawn('taskkill', ['/pid', proc.pid.toString(), '/T', '/F']);
        } else {
          try {
            process.kill(-proc.pid, 'SIGTERM');
            setTimeout(() => {
              try {
                process.kill(-proc.pid, 'SIGKILL');
              } catch (_error) {}
            }, 1000);
          } catch (e) {
            log.error(`Failed to kill process group: ${e}`);
            proc.kill('SIGKILL');
          }
        }
      } catch (e) {
        log.error(`Failed to kill backend process: ${e}`);
      }
    };

    const pollHealthEndpoint = (): void => {
      let attempts = 0;
      const maxAttempts = Math.ceil(
        BACKEND_READY_TIMEOUT_MS / BACKEND_HEALTH_CHECK_INTERVAL_MS
      );

      healthCheckInterval = setInterval(() => {
        attempts++;
        const healthUrl = `http://127.0.0.1:${port}/health`;
        log.debug(
          `Health check attempt ${attempts}/${maxAttempts}: ${healthUrl}`
        );

        const req = http.get(
          healthUrl,
          { timeout: BACKEND_HEALTH_REQUEST_TIMEOUT_MS },
          (res) => {
            if (res.statusCode === 200) {
              log.info(
                `Backend health check passed after ${attempts} attempts`
              );
              started = true;
              clearTimeout(startTimeout);
              if (healthCheckInterval) clearInterval(healthCheckInterval);
              resolve(node_process);
            } else {
              // Non-200 status (e.g., 404), continue polling unless max attempts reached
              if (attempts >= maxAttempts) {
                log.error(
                  `Backend health check failed after ${attempts} attempts with status ${res.statusCode}`
                );
                started = true;
                clearTimeout(startTimeout);
                if (healthCheckInterval) clearInterval(healthCheckInterval);
                killBackendProcess(node_process);
                reject(
                  new Error(
                    `Backend health check failed: HTTP ${res.statusCode}`
                  )
                );
              }
            }
          }
        );

        req.on('error', () => {
          // Connection error - backend might not be ready yet, continue polling
          if (attempts >= maxAttempts) {
            log.error(
              `Backend health check failed after ${attempts} attempts: unable to connect`
            );
            started = true;
            clearTimeout(startTimeout);
            if (healthCheckInterval) clearInterval(healthCheckInterval);
            killBackendProcess(node_process);
            reject(new Error('Backend health check failed: unable to connect'));
          }
        });

        req.on('timeout', () => {
          req.destroy();
          if (attempts >= maxAttempts) {
            log.error(
              `Backend health check timed out after ${attempts} attempts`
            );
            started = true;
            clearTimeout(startTimeout);
            if (healthCheckInterval) clearInterval(healthCheckInterval);
            killBackendProcess(node_process);
            reject(new Error('Backend health check timed out'));
          }
        });
      }, BACKEND_HEALTH_CHECK_INTERVAL_MS);
    };

    node_process.stderr.on('data', (data) => {
      displayFilteredLogs(data);

      if (
        data.toString().includes('Address already in use') ||
        data.toString().includes('bind() failed')
      ) {
        if (!started) {
          started = true;
          clearTimeout(startTimeout);
          clearTimeout(initialDelay);
          if (healthCheckInterval) clearInterval(healthCheckInterval);
          killBackendProcess(node_process);
          reject(new Error(`Port ${port} is already in use`));
        }
      }
    });

    node_process.on('error', (err) => {
      log.error(`Backend process error: ${err.message}`);
      if (!started) {
        started = true;
        clearTimeout(startTimeout);
        clearTimeout(initialDelay);
        if (healthCheckInterval) clearInterval(healthCheckInterval);
        reject(new Error(`Failed to spawn backend process: ${err.message}`));
      }
    });

    node_process.on('close', async (code, signal) => {
      log.info(`Backend process closed with code ${code}, signal ${signal}`);
      clearTimeout(startTimeout);
      clearTimeout(initialDelay);
      if (healthCheckInterval) clearInterval(healthCheckInterval);

      if (!started) {
        log.info(`Backend exited before ready, cleaning up port ${port}...`);
        await killProcessOnPort(port);
        reject(stoppedError('The Brain', code ?? signal));
      }
    });
  });
}

function checkPortAvailable(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const server = net.createServer();

    // Set a timeout to prevent hanging
    const timeout = setTimeout(() => {
      server.close();
      resolve(false);
    }, 1000);

    server.once('error', (err: any) => {
      clearTimeout(timeout);
      if (err.code === 'EADDRINUSE') {
        // Try to connect to the port to verify it's truly in use
        const client = new net.Socket();
        client.setTimeout(500);

        client.once('connect', () => {
          client.destroy();
          resolve(false); // Port is definitely in use
        });

        client.once('error', () => {
          client.destroy();
          // Port might be in a weird state, consider it unavailable
          resolve(false);
        });

        client.once('timeout', () => {
          client.destroy();
          resolve(false);
        });

        client.connect(port, '127.0.0.1');
      } else {
        resolve(false);
      }
    });

    server.once('listening', () => {
      clearTimeout(timeout);
      server.close(() => {
        console.log('try port', port);
        resolve(true);
      }); // port available, close then return
    });

    // force listen all addresses, prevent judgment
    server.listen({ port, host: '127.0.0.1', exclusive: true });
  });
}

async function killProcessOnPort(port: number): Promise<boolean> {
  try {
    const platform = process.platform;

    if (platform === 'win32') {
      // 1. get pid of process listen on port
      const { stdout: netstatOut } = await execAsync(
        `netstat -ano | findstr LISTENING | findstr :${port}`
      );
      const lines = netstatOut.trim().split(/\r?\n/).filter(Boolean);
      if (lines.length === 0) {
        console.log(`no process listen on port ${port}`);
        return true;
      }

      // get pid from last field
      const pid = lines[0].trim().split(/\s+/).pop();
      if (!pid || isNaN(Number(pid))) {
        console.log(`Invalid PID extracted for port ${port}: ${pid}`);
        return false;
      }

      console.log(`Killing PID: ${pid}`);
      await execAsync(`taskkill /F /PID ${pid}`);
    } else if (platform === 'darwin') {
      await execAsync(`lsof -ti:${port} | xargs kill -9 2>/dev/null || true`);
    } else {
      await execAsync(`fuser -k ${port}/tcp 2>/dev/null || true`);
    }

    // Wait a bit for the process to be killed
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Check if port is now available
    return await checkPortAvailable(port);
  } catch (error) {
    log.error(`Failed to kill process on port ${port}:`, error);
    return false;
  }
}

async function findAvailablePort(
  startPort: number,
  maxAttempts = 50
): Promise<number> {
  const triedPorts = new Set<number>();

  const tryPort = async (port: number): Promise<number | null> => {
    if (triedPorts.has(port)) return null;
    triedPorts.add(port);

    const available = await checkPortAvailable(port);
    if (available) {
      return port;
    }

    const killed = await killProcessOnPort(port);
    if (killed) {
      return port;
    }

    return null;
  };

  // return when found port
  for (let offset = 0; offset < maxAttempts; offset++) {
    const port = startPort + offset;
    const found = await tryPort(port);
    if (found) return found;
  }

  throw new Error(
    `No available port found in range ${startPort} ~ ${startPort + maxAttempts - 1}`
  );
}
