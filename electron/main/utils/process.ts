// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { execFileSync, spawn } from 'child_process';
import { app } from 'electron';
import log from 'electron-log';
import fs from 'fs';
import path from 'path';
import { dataHome } from './dataHome';

export function getResourcePath() {
  return path.join(app.getAppPath(), 'resources');
}

export function getBackendPath() {
  return path.join(app.getAppPath(), 'backend');
}

export function runInstallScript(scriptPath: string): Promise<boolean> {
  return new Promise<boolean>((resolve, reject) => {
    const installScriptPath = path.join(
      getResourcePath(),
      'scripts',
      scriptPath
    );
    log.info(`Running script at: ${installScriptPath}`);

    const nodeProcess = spawn(process.execPath, [installScriptPath], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
    });

    let stderrOutput = '';

    nodeProcess.stdout.on('data', (data) => {
      log.info(`Script output: ${data}`);
    });

    nodeProcess.stderr.on('data', (data) => {
      const errorMsg = data.toString();
      stderrOutput += errorMsg;
      log.error(`Script error: ${errorMsg}`);
    });

    nodeProcess.on('close', (code) => {
      if (code === 0) {
        log.info('Script completed successfully');
        resolve(true);
      } else {
        log.error(`Script exited with code ${code}`);
        const errorMessage =
          stderrOutput.trim() || `Script exited with code ${code}`;
        reject(new Error(errorMessage));
      }
    });
  });
}

export async function getBinaryName(name: string): Promise<string> {
  if (process.platform === 'win32') {
    return `${name}.exe`;
  }
  return name;
}

export async function getBinaryPath(name?: string): Promise<string> {
  // In dev: prefer system PATH uv (e.g. Homebrew) for speed - reuses existing cache
  if (name === 'uv') {
    try {
      const whichCmd = process.platform === 'win32' ? 'where.exe' : 'which';
      const found = execFileSync(whichCmd, [name], {
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'pipe'],
      }).trim();
      const systemPath = found.split(/\r?\n/)[0]?.trim();
      if (systemPath && fs.existsSync(systemPath)) {
        log.info(`[DEV] Using system uv from PATH: ${systemPath}`);
        return systemPath;
      }
    } catch {
      // Not found on PATH, fall through to .northgtm/bin
    }
  }

  const binariesDir = path.join(dataHome(), '.northgtm', 'bin');

  // Ensure .northgtm/bin directory exists
  if (!fs.existsSync(binariesDir)) {
    fs.mkdirSync(binariesDir, { recursive: true });
  }

  if (!name) {
    return binariesDir;
  }

  const binaryName = await getBinaryName(name);
  return path.join(binariesDir, binaryName);
}

export function getCachePath(folder: string): string {
  const cacheDir = path.join(dataHome(), '.northgtm', 'cache', folder);

  // Ensure cache directory exists
  if (!fs.existsSync(cacheDir)) {
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  return cacheDir;
}

/**
 * Get the Python executable path from a venv directory.
 * Use this to directly invoke venv's python, avoiding uv/launcher placeholder issues.
 */
export function getVenvPythonPath(venvPath: string): string {
  const isWindows = process.platform === 'win32';
  return isWindows
    ? path.join(venvPath, 'Scripts', 'python.exe')
    : path.join(venvPath, 'bin', 'python');
}

/**
 * Get path to backend venv for the given version.
 * @param version App version
 * @returns Path to backend venv
 */
export function getVenvPath(version: string): string {
  const venvDir = path.join(
    dataHome(),
    '.northgtm',
    'venvs',
    `backend-${version}`
  );

  // Ensure venvs directory exists (parent of the actual venv)
  const venvsBaseDir = path.dirname(venvDir);
  if (!fs.existsSync(venvsBaseDir)) {
    fs.mkdirSync(venvsBaseDir, { recursive: true });
  }

  return venvDir;
}

/**
 * Create npm/npx wrapper scripts that use nodejs_wheel Python API.
 * The bin/npm from nodejs_wheel can fail with "Cannot find module '../lib/cli.js'"
 * when invoked directly. Using the Python API avoids this.
 */
export function ensureNpmWrappersForBrowserToolkit(
  venvPath: string
): string | null {
  const pythonPath = getVenvPythonPath(venvPath);
  if (!fs.existsSync(pythonPath)) return null;

  const northgtmBinDir = path.join(dataHome(), '.northgtm', 'bin');
  fs.mkdirSync(northgtmBinDir, { recursive: true });

  // Store wrapper target so wrappers are recreated when venv path changes (e.g. app upgrade)
  const wrapperVersion = `wrapper:${pythonPath}`;
  const versionFile = path.join(northgtmBinDir, '.npm_wrapper_version');
  const storedVersion = fs.existsSync(versionFile)
    ? fs.readFileSync(versionFile, 'utf-8').trim()
    : '';

  const npmWrapper = path.join(
    northgtmBinDir,
    process.platform === 'win32' ? 'npm.cmd' : 'npm'
  );
  const npxWrapper = path.join(
    northgtmBinDir,
    process.platform === 'win32' ? 'npx.cmd' : 'npx'
  );

  // Recreate wrappers when: version changed, wrappers missing, or existing shebang points to wrong Python
  const needsUpdate =
    storedVersion !== wrapperVersion ||
    !fs.existsSync(npmWrapper) ||
    !fs.existsSync(npxWrapper) ||
    (process.platform !== 'win32' &&
      fs.existsSync(npmWrapper) &&
      !fs.readFileSync(npmWrapper, 'utf-8').startsWith(`#!${pythonPath}`));

  if (needsUpdate) {
    try {
      if (process.platform === 'win32') {
        const npmContent = `@echo off
"${pythonPath.replace(/\//g, '\\')}" -c "import sys; from nodejs_wheel import npm; sys.exit(npm(sys.argv[1:]))" %*
`;
        const npxContent = `@echo off
"${pythonPath.replace(/\//g, '\\')}" -c "import sys; from nodejs_wheel import npx; sys.exit(npx(sys.argv[1:]))" %*
`;
        fs.writeFileSync(npmWrapper, npmContent, 'utf-8');
        fs.writeFileSync(npxWrapper, npxContent, 'utf-8');
      } else {
        const shebang = `#!${pythonPath}\n`;
        const npmContent =
          shebang +
          `import sys
from nodejs_wheel import npm
sys.exit(npm(sys.argv[1:]))
`;
        const npxContent =
          shebang +
          `import sys
from nodejs_wheel import npx
sys.exit(npx(sys.argv[1:]))
`;
        fs.writeFileSync(npmWrapper, npmContent, 'utf-8');
        fs.writeFileSync(npxWrapper, npxContent, 'utf-8');
        fs.chmodSync(npmWrapper, 0o755);
        fs.chmodSync(npxWrapper, 0o755);
      }
      fs.writeFileSync(versionFile, wrapperVersion, 'utf-8');
      log.info(`[VENV] Created npm/npx wrappers at ${northgtmBinDir}`);
    } catch (error) {
      log.warn(`[VENV] Failed to create npm wrappers: ${error}`);
      return null;
    }
  }

  return northgtmBinDir;
}

/**
 * Find nodejs-wheel npm path in venv for browser toolkit.
 * Prefer Python API wrappers over direct bin (which can fail with cli.js error).
 */
export function findNodejsWheelNpmPath(venvPath: string): string | null {
  // Prefer wrapper scripts that use Python API (avoids bin/npm "../lib/cli.js" error)
  const wrapperDir = ensureNpmWrappersForBrowserToolkit(venvPath);
  if (wrapperDir) {
    const npmWrapper = path.join(
      wrapperDir,
      process.platform === 'win32' ? 'npm.cmd' : 'npm'
    );
    const npxWrapper = path.join(
      wrapperDir,
      process.platform === 'win32' ? 'npx.cmd' : 'npx'
    );
    if (fs.existsSync(npmWrapper) && fs.existsSync(npxWrapper)) {
      return wrapperDir;
    }
  }

  // Fallback to nodejs_wheel/bin (may fail with cli.js error)
  return findNodejsWheelBinPath(venvPath);
}

/**
 * Find nodejs_wheel/bin directory for the node executable.
 * Browser toolkit needs node in PATH (npm/npx use our wrappers from ~/.northgtm/bin).
 */
export function findNodejsWheelBinPath(venvPath: string): string | null {
  try {
    const libPath = path.join(venvPath, 'lib');
    if (!fs.existsSync(libPath)) return null;

    const pythonDirs = fs
      .readdirSync(libPath)
      .filter((n) => n.startsWith('python'));
    if (pythonDirs.length === 0) return null;

    for (const pythonDir of pythonDirs) {
      const sitePackages = path.join(libPath, pythonDir, 'site-packages');
      const nodejsWheelBin = path.join(sitePackages, 'nodejs_wheel', 'bin');
      const nodePath = path.join(
        nodejsWheelBin,
        process.platform === 'win32' ? 'node.exe' : 'node'
      );

      if (fs.existsSync(nodePath)) {
        return nodejsWheelBin;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function getVenvsBaseDir(): string {
  return path.join(dataHome(), '.northgtm', 'venvs');
}

/**
 * Packages to install in the terminal base venv.
 * These are commonly used packages for terminal tasks (data processing, visualization, etc.)
 * Keep this list minimal - users can install additional packages as needed.
 */
export const TERMINAL_BASE_PACKAGES = [
  'pandas',
  'numpy',
  'matplotlib',
  'requests',
  'openpyxl',
  'beautifulsoup4',
  'pillow',
  'plotly',
];

/**
 * Get path to the terminal base venv.
 * This is a lightweight venv with common packages for terminal tasks,
 * separate from the backend venv.
 */
export function getTerminalVenvPath(version: string): string {
  const venvDir = path.join(
    dataHome(),
    '.northgtm',
    'venvs',
    `terminal_base-${version}`
  );

  // Ensure venvs directory exists
  const venvsBaseDir = path.dirname(venvDir);
  if (!fs.existsSync(venvsBaseDir)) {
    fs.mkdirSync(venvsBaseDir, { recursive: true });
  }

  return venvDir;
}

export async function cleanupOldVenvs(currentVersion: string): Promise<void> {
  const venvsBaseDir = getVenvsBaseDir();

  // Check if venvs directory exists
  if (!fs.existsSync(venvsBaseDir)) {
    return;
  }

  // Patterns to match: backend-{version} and terminal_base-{version}
  const venvPatterns = [
    { prefix: 'backend-', regex: /^backend-(.+)$/ },
    { prefix: 'terminal_base-', regex: /^terminal_base-(.+)$/ },
  ];

  try {
    const entries = fs.readdirSync(venvsBaseDir, { withFileTypes: true });

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      for (const pattern of venvPatterns) {
        if (entry.name.startsWith(pattern.prefix)) {
          const versionMatch = entry.name.match(pattern.regex);
          if (versionMatch && versionMatch[1] !== currentVersion) {
            const oldVenvPath = path.join(venvsBaseDir, entry.name);
            console.log(`Cleaning up old venv: ${oldVenvPath}`);

            try {
              // Remove old venv directory recursively
              fs.rmSync(oldVenvPath, { recursive: true, force: true });
              console.log(`Successfully removed old venv: ${entry.name}`);
            } catch (err) {
              console.error(`Failed to remove old venv ${entry.name}:`, err);
            }
          }
          break; // Found matching pattern, no need to check others
        }
      }
    }
  } catch (err) {
    console.error('Error during venv cleanup:', err);
  }
}

export async function isBinaryExists(name: string): Promise<boolean> {
  const cmd = await getBinaryPath(name);

  return fs.existsSync(cmd);
}

/**
 * Get unified UV environment variables for consistent Python environment management.
 * This ensures both installation and runtime use the same paths.
 * @param version - The app version for venv path
 * @returns Environment variables for UV commands
 */
export function getUvEnv(version: string): Record<string, string> {
  return {
    UV_PYTHON_INSTALL_DIR: getCachePath('uv_python'),
    UV_TOOL_DIR: getCachePath('uv_tool'),
    UV_PROJECT_ENVIRONMENT: getVenvPath(version),
    UV_HTTP_TIMEOUT: '300',
  };
}

export async function killProcessByName(name: string): Promise<void> {
  const platform = process.platform;
  try {
    if (platform === 'win32') {
      await new Promise<void>((resolve, reject) => {
        // /F = force, /IM = image name
        const cmd = spawn('taskkill', ['/F', '/IM', `${name}.exe`]);
        cmd.on('close', (code) => {
          // code 0 = success, code 128 = process not found (which is fine)
          if (code === 0 || code === 128) resolve();
          else reject(new Error(`taskkill exited with code ${code}`));
        });
        cmd.on('error', reject);
      });
    } else {
      await new Promise<void>((resolve, reject) => {
        const cmd = spawn('pkill', ['-9', name]);
        cmd.on('close', (code) => {
          // code 0 = success, code 1 = no process found (which is fine)
          if (code === 0 || code === 1) resolve();
          else reject(new Error(`pkill exited with code ${code}`));
        });
        cmd.on('error', reject);
      });
    }
  } catch (err) {
    // Ignore errors, just best effort
    log.warn(`Failed to kill process ${name}:`, err);
  }
}
