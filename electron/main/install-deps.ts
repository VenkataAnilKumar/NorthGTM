// SPDX-License-Identifier: Apache-2.0
// Copyright 2025-2026 NorthGTM contributors

import { spawn } from 'child_process';
import { app } from 'electron';
import log from 'electron-log';
import fs from 'node:fs';
import path from 'node:path';
import { StartupError } from './services/reasons';
import {
  cleanupOldVenvs,
  getBackendPath,
  getBinaryPath,
  getCachePath,
  getTerminalVenvPath,
  getUvEnv,
  getVenvPath,
  getVenvPythonPath,
  isBinaryExists,
  runInstallScript,
  TERMINAL_BASE_PACKAGES,
} from './utils/process';

const userData = app.getPath('userData');
const versionFile = path.join(userData, 'version.txt');

export type PromiseReturnType = {
  message: string;
  success: boolean;
};

/** Whether this version's Python packages still have to be installed. */
export async function needsPackageInstall(): Promise<boolean> {
  const version = app.getVersion();
  return !(
    fs.existsSync(versionFile) &&
    fs.readFileSync(versionFile, 'utf-8').trim() === version &&
    (await isBinaryExists('uv')) &&
    (await isBinaryExists('bun')) &&
    fs.existsSync(path.join(getVenvPath(version), 'pyvenv.cfg'))
  );
}

/** Installs them, and remembers for which version. */
export async function installPackages(): Promise<void> {
  const version = app.getVersion();
  const result = await installDependencies(version);
  if (!result.success)
    throw new StartupError({ kind: 'package-install' }, result.message);
  fs.writeFileSync(versionFile, version);
}

/**
 * Check if command line tools are installed, install if not
 */
export async function installCommandTool(): Promise<PromiseReturnType> {
  try {
    const ensureInstalled = async (
      toolName: 'uv' | 'bun',
      scriptName: string
    ): Promise<PromiseReturnType> => {
      if (await isBinaryExists(toolName)) {
        return { message: `${toolName} already installed`, success: true };
      }

      console.log(`start install ${toolName}`);
      try {
        await runInstallScript(scriptName);
        const installed = await isBinaryExists(toolName);

        if (installed) {
          return {
            message: `${toolName} installed successfully`,
            success: true,
          };
        } else {
          const errorMsg = `${toolName} installation failed: binary not found after installation`;
          return {
            message: errorMsg,
            success: false,
          };
        }
      } catch (scriptError) {
        const errorMsg = `${toolName} installation failed: ${
          scriptError instanceof Error
            ? scriptError.message
            : String(scriptError)
        }`;
        return {
          message: errorMsg,
          success: false,
        };
      }
    };

    const uvResult = await ensureInstalled('uv', 'install-uv.js');
    if (!uvResult.success) {
      return { message: uvResult.message, success: false };
    }

    const bunResult = await ensureInstalled('bun', 'install-bun.js');
    if (!bunResult.success) {
      return { message: bunResult.message, success: false };
    }

    return { message: 'Command tools installed successfully', success: true };
  } catch (error) {
    const errorMessage = `Command tool installation failed: ${error}`;
    log.error(
      '[DEPS INSTALL] Exception during command tool installation:',
      error
    );
    return { message: errorMessage, success: false };
  }
}

let uv_path: string;
const backendPath = getBackendPath();

// const proxyArgs = ['--default-index', 'https://pypi.tuna.tsinghua.edu.cn/simple']
const proxyArgs = [
  '--default-index',
  'https://mirrors.aliyun.com/pypi/simple/',
];

class InstallLogs {
  private node_process;
  private version: string;

  constructor(extraArgs: string[], version: string) {
    console.log('start install dependencies', extraArgs, 'version:', version);
    this.version = version;

    this.node_process = spawn(
      uv_path,
      [
        'sync',
        '--no-dev',
        '--cache-dir',
        getCachePath('uv_cache'),
        ...extraArgs,
      ],
      {
        cwd: backendPath,
        env: {
          ...process.env,
          ...getUvEnv(version),
        },
      }
    );
  }

  /**Display filtered logs based on severity */
  displayFilteredLogs(data: String) {
    if (!data) return;
    const msg = data.toString().trimEnd();
    if (
      msg.toLowerCase().includes('error') ||
      msg.toLowerCase().includes('traceback')
    ) {
      log.error(`BACKEND: [DEPS INSTALL] ${msg}`);
    } else {
      log.info(`BACKEND: [DEPS INSTALL] ${msg}`);
    }
  }

  /**Handle stdout data */
  onStdout() {
    this.node_process.stdout.on('data', (data: any) => {
      this.displayFilteredLogs(data);
    });
  }

  /**Handle stderr data */
  onStderr() {
    this.node_process.stderr.on('data', (data: any) => {
      this.displayFilteredLogs(data);
    });
  }

  /**Handle process close event */
  onClose(resolveInner: (code: number | null) => void) {
    this.node_process.on('close', resolveInner);
  }
}

const runInstall = (extraArgs: string[], version: string) => {
  const installLogs = new InstallLogs(extraArgs, version);
  return new Promise<PromiseReturnType>((resolveInner, rejectInner) => {
    try {
      installLogs.onStdout();
      installLogs.onStderr();
      installLogs.onClose((code) => {
        console.log('install dependencies end', code === 0);
        resolveInner({
          message:
            code === 0
              ? 'Installation completed successfully'
              : `Installation failed with code ${code}`,
          success: code === 0,
        });
      });
    } catch (err) {
      log.error('run install failed', err);
      rejectInner({ message: `Installation failed: ${err}`, success: false });
    }
  });
};

/**
 * Install terminal base venv with common packages for terminal tasks.
 * This is a lightweight venv separate from the backend venv.
 */
async function installTerminalBaseVenv(
  version: string
): Promise<PromiseReturnType> {
  const terminalVenvPath = getTerminalVenvPath(version);
  const pythonPath =
    process.platform === 'win32'
      ? path.join(terminalVenvPath, 'Scripts', 'python.exe')
      : path.join(terminalVenvPath, 'bin', 'python');
  // Marker file to indicate packages were installed successfully
  const installedMarker = path.join(terminalVenvPath, '.packages_installed');

  // Check if terminal base venv already exists and packages are installed
  if (fs.existsSync(pythonPath) && fs.existsSync(installedMarker)) {
    log.info(
      '[DEPS INSTALL] Terminal base venv already exists with packages, skipping creation'
    );
    return { message: 'Terminal base venv already exists', success: true };
  }

  // If python exists but marker doesn't, packages may not be installed - need to reinstall
  const needsPackageInstall =
    fs.existsSync(pythonPath) && !fs.existsSync(installedMarker);

  if (needsPackageInstall) {
    log.info(
      '[DEPS INSTALL] Terminal venv exists but packages not installed, installing packages...'
    );
  } else {
    log.info('[DEPS INSTALL] Creating terminal base venv...');
  }

  try {
    const uvEnv = getUvEnv(version);

    // Create the venv using uv (skip if only need package install)
    if (!needsPackageInstall) {
      const venvArgs = ['venv', '--python', '3.11', terminalVenvPath];

      await new Promise<void>((resolve, reject) => {
        const createVenv = spawn(uv_path, venvArgs, {
          env: {
            ...process.env,
            ...uvEnv,
          },
        });

        createVenv.stdout.on('data', (data) => {
          log.info(`[DEPS INSTALL] terminal venv: ${data}`);
        });

        createVenv.stderr.on('data', (data) => {
          log.info(`[DEPS INSTALL] terminal venv: ${data}`);
        });

        createVenv.on('close', (code) => {
          if (code === 0) {
            resolve();
          } else {
            reject(
              new Error(`Failed to create terminal venv, exit code: ${code}`)
            );
          }
        });

        createVenv.on('error', reject);
      });
    }

    // Install base packages
    log.info('[DEPS INSTALL] Installing terminal base packages...');

    await new Promise<void>((resolve, reject) => {
      const installPkgs = spawn(
        uv_path,
        ['pip', 'install', '--python', pythonPath, ...TERMINAL_BASE_PACKAGES],
        {
          env: {
            ...process.env,
            ...uvEnv,
          },
        }
      );

      installPkgs.stdout.on('data', (data) => {
        log.info(`[DEPS INSTALL] terminal packages: ${data}`);
      });

      installPkgs.stderr.on('data', (data) => {
        log.info(`[DEPS INSTALL] terminal packages: ${data}`);
      });

      installPkgs.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          reject(
            new Error(`Failed to install terminal packages, exit code: ${code}`)
          );
        }
      });

      installPkgs.on('error', reject);
    });

    // Create marker file to indicate successful installation
    fs.writeFileSync(installedMarker, new Date().toISOString());
    log.info('[DEPS INSTALL] Terminal base venv created successfully');
    return {
      message: 'Terminal base venv created successfully',
      success: true,
    };
  } catch (error) {
    log.error('[DEPS INSTALL] Failed to create terminal base venv:', error);
    return {
      message: `Failed to create terminal base venv: ${error}`,
      success: false,
    };
  }
}

async function installDependencies(
  version: string
): Promise<PromiseReturnType> {
  uv_path = await getBinaryPath('uv');
  const venvPath = getVenvPath(version);

  const handleInstallOperations = {
    spawnBabel: (message: 'mirror' | 'main' = 'main') => {
      log.info('[DEPS INSTALL] Script completed successfully');
      console.log(
        `Install Dependencies completed ${message} for version ${version}`
      );
      console.log(`Virtual environment path: ${venvPath}`);
      const pythonPath = getVenvPythonPath(venvPath);
      spawn(
        pythonPath,
        ['-m', 'babel.messages.frontend', 'compile', '-d', 'lang'],
        {
          cwd: backendPath,
          env: { ...process.env },
        }
      );
    },
    installHybridBrowserDependencies: async (): Promise<boolean> => {
      try {
        // Find the hybrid_browser_toolkit ts directory in the virtual environment
        // Need to determine the Python version to construct the correct path
        let sitePackagesPath: string | null = null;
        const libPath = path.join(venvPath, 'lib');

        // Try to find the site-packages directory (it varies by Python version)
        if (fs.existsSync(libPath)) {
          const libContents = fs.readdirSync(libPath);
          const pythonDir = libContents.find((name) =>
            name.startsWith('python')
          );
          if (pythonDir) {
            sitePackagesPath = path.join(libPath, pythonDir, 'site-packages');
          }
        }

        if (!sitePackagesPath || !fs.existsSync(sitePackagesPath)) {
          log.warn(
            '[DEPS INSTALL] site-packages directory not found in venv, skipping npm install'
          );
          return true; // Not an error if the venv structure is different
        }

        const toolkitPath = path.join(
          sitePackagesPath,
          'camel',
          'toolkits',
          'hybrid_browser_toolkit',
          'ts'
        );

        if (!fs.existsSync(toolkitPath)) {
          log.warn(
            '[DEPS INSTALL] hybrid_browser_toolkit ts directory not found at ' +
              toolkitPath +
              ', skipping npm install'
          );
          return true; // Not an error if the toolkit isn't installed
        }

        // Check if npm dependencies are already installed
        const npmMarkerPath = path.join(
          toolkitPath,
          '.npm_dependencies_installed'
        );
        const nodeModulesPath = path.join(toolkitPath, 'node_modules');
        const distPath = path.join(toolkitPath, 'dist');

        // Check if marker exists and verify version
        if (
          fs.existsSync(npmMarkerPath) &&
          fs.existsSync(nodeModulesPath) &&
          fs.existsSync(distPath)
        ) {
          try {
            const markerContent = JSON.parse(
              fs.readFileSync(npmMarkerPath, 'utf-8')
            );
            if (markerContent.version === version) {
              log.info(
                '[DEPS INSTALL] hybrid_browser_toolkit npm dependencies already installed for current version, skipping...'
              );
              return true;
            } else {
              log.info(
                '[DEPS INSTALL] npm dependencies installed for different version, will reinstall...'
              );
              // Clean up old installation
              fs.unlinkSync(npmMarkerPath);
            }
          } catch (error) {
            log.warn(
              '[DEPS INSTALL] Could not read npm marker file, will reinstall...',
              error
            );
            // If we can't read the marker, assume we need to reinstall
          }
        }

        log.info(
          '[DEPS INSTALL] Installing hybrid_browser_toolkit npm dependencies...'
        );

        // Try to find npm - first try system npm, then try uv run npm
        let npmCommand: string[];
        const testNpm = spawn('npm', ['--version'], { shell: true });
        const npmExists = await new Promise<boolean>((resolve) => {
          testNpm.on('close', (code) => resolve(code === 0));
          testNpm.on('error', () => resolve(false));
        });

        if (npmExists) {
          // Use system npm directly
          npmCommand = ['npm'];
          log.info('[DEPS INSTALL] Using system npm for installation');
        } else {
          // Try uv run npm (might not work if nodejs-wheel isn't properly set up)
          // Quote the path to handle spaces in username on Windows
          npmCommand = [`"${uv_path}"`, 'run', 'npm'];
          log.info('[DEPS INSTALL] Attempting to use uv run npm');
        }

        // Run npm install
        const npmCacheDir = path.join(venvPath, '.npm-cache');
        if (!fs.existsSync(npmCacheDir)) {
          fs.mkdirSync(npmCacheDir, { recursive: true });
        }

        const npmInstall = spawn(
          npmCommand[0],
          [...npmCommand.slice(1), 'install'],
          {
            cwd: toolkitPath,
            env: {
              ...process.env,
              UV_PROJECT_ENVIRONMENT: venvPath,
              npm_config_cache: npmCacheDir,
            },
            shell: true, // Important for Windows
          }
        );

        await new Promise<void>((resolve, reject) => {
          if (npmInstall.stdout) {
            npmInstall.stdout.on('data', (data) => {
              log.info(`[DEPS INSTALL] npm install: ${data}`);
            });
          }

          if (npmInstall.stderr) {
            npmInstall.stderr.on('data', (data) => {
              log.warn(`[DEPS INSTALL] npm install stderr: ${data}`);
            });
          }

          npmInstall.on('close', (code) => {
            if (code === 0) {
              log.info('[DEPS INSTALL] npm install completed successfully');
              resolve();
            } else {
              log.error(`[DEPS INSTALL] npm install failed with code ${code}`);
              reject(new Error(`npm install failed with code ${code}`));
            }
          });

          npmInstall.on('error', (err) => {
            log.error(`[DEPS INSTALL] npm install process error: ${err}`);
            reject(err);
          });
        });

        // Run npm build (use the same npm command as install)
        log.info(
          '[DEPS INSTALL] Building hybrid_browser_toolkit TypeScript...'
        );

        const buildArgs =
          npmCommand[0] === 'npm'
            ? ['run', 'build']
            : [...npmCommand.slice(1), 'run', 'build'];
        const npmBuild = spawn(npmCommand[0], buildArgs, {
          cwd: toolkitPath,
          env: {
            ...process.env,
            UV_PROJECT_ENVIRONMENT: venvPath,
            npm_config_cache: npmCacheDir,
          },
          shell: true, // Important for Windows
        });

        await new Promise<void>((resolve, reject) => {
          if (npmBuild.stdout) {
            npmBuild.stdout.on('data', (data) => {
              log.info(`[DEPS INSTALL] npm build: ${data}`);
            });
          }

          if (npmBuild.stderr) {
            npmBuild.stderr.on('data', (data) => {
              // TypeScript build warnings are common, don't treat as errors
              log.info(`[DEPS INSTALL] npm build output: ${data}`);
            });
          }

          npmBuild.on('close', (code) => {
            if (code === 0) {
              log.info(
                '[DEPS INSTALL] TypeScript build completed successfully'
              );
              resolve();
            } else {
              log.error(
                `[DEPS INSTALL] TypeScript build failed with code ${code}`
              );
              reject(new Error(`TypeScript build failed with code ${code}`));
            }
          });

          npmBuild.on('error', (err) => {
            log.error(`[DEPS INSTALL] npm build process error: ${err}`);
            reject(err);
          });
        });

        // Optionally install Playwright browsers
        try {
          log.info('[DEPS INSTALL] Installing Playwright browsers...');
          const npxCommand =
            npmCommand[0] === 'npm' ? ['npx'] : [`"${uv_path}"`, 'run', 'npx'];
          const playwrightInstall = spawn(
            npxCommand[0],
            [...npxCommand.slice(1), 'playwright', 'install'],
            {
              cwd: toolkitPath,
              env: {
                ...process.env,
                UV_PROJECT_ENVIRONMENT: venvPath,
              },
              shell: true,
            }
          );

          await new Promise<void>((resolve) => {
            playwrightInstall.on('close', (code) => {
              if (code === 0) {
                log.info(
                  '[DEPS INSTALL] Playwright browsers installed successfully'
                );
                // Create marker file
                const markerPath = path.join(
                  toolkitPath,
                  '.playwright_installed'
                );
                fs.writeFileSync(markerPath, 'installed');
              } else {
                log.warn(
                  '[DEPS INSTALL] Playwright installation failed, but continuing anyway'
                );
              }
              resolve();
            });

            playwrightInstall.on('error', (err) => {
              log.warn(
                '[DEPS INSTALL] Playwright installation process error:',
                err
              );
              resolve(); // Non-critical, continue
            });
          });
        } catch (error) {
          log.warn(
            '[DEPS INSTALL] Failed to install Playwright browsers:',
            error
          );
          // Non-critical, continue
        }

        // Create marker file to indicate npm dependencies are installed
        fs.writeFileSync(
          npmMarkerPath,
          JSON.stringify({
            installedAt: new Date().toISOString(),
            version: version,
          })
        );
        log.info('[DEPS INSTALL] Created npm dependencies marker file');

        log.info(
          '[DEPS INSTALL] hybrid_browser_toolkit dependencies installed successfully'
        );
        return true;
      } catch (error) {
        log.error(
          '[DEPS INSTALL] Failed to install hybrid_browser_toolkit dependencies:',
          error
        );
        // Don't fail the entire installation if this fails
        return false;
      }
    },
  };

  return new Promise<PromiseReturnType>(async (resolve, _reject) => {
    console.log('start install dependencies');
    const isInstalCommandTool = await installCommandTool();
    if (!isInstalCommandTool.success) {
      log.error(
        '[DEPS INSTALL] Command tool installation failed:',
        isInstalCommandTool.message
      );
      resolve({ message: 'Command tool installation failed', success: false });
      return;
    }

    // Clean up npm dependencies marker when reinstalling Python deps
    // This ensures npm deps are reinstalled when Python environment changes
    try {
      let sitePackagesPath: string | null = null;
      const libPath = path.join(venvPath, 'lib');

      if (fs.existsSync(libPath)) {
        const libContents = fs.readdirSync(libPath);
        const pythonDir = libContents.find((name) => name.startsWith('python'));
        if (pythonDir) {
          sitePackagesPath = path.join(libPath, pythonDir, 'site-packages');
        }
      }

      if (sitePackagesPath) {
        const npmMarkerPath = path.join(
          sitePackagesPath,
          'camel',
          'toolkits',
          'hybrid_browser_toolkit',
          'ts',
          '.npm_dependencies_installed'
        );
        if (fs.existsSync(npmMarkerPath)) {
          fs.unlinkSync(npmMarkerPath);
          log.info(
            '[DEPS INSTALL] Removed npm dependencies marker for fresh installation'
          );
        }
      }
    } catch (error) {
      log.warn('[DEPS INSTALL] Could not clean npm marker file:', error);
      // Non-critical, continue
    }

    // try default install
    const installSuccess = await runInstall([], version);
    if (installSuccess.success) {
      // Install terminal base venv (lightweight venv for terminal tasks)
      log.info('[DEPS INSTALL] Installing terminal base venv...');
      const terminalResult = await installTerminalBaseVenv(version);
      if (!terminalResult.success) {
        log.warn(
          '[DEPS INSTALL] Terminal base venv installation failed, but continuing...',
          terminalResult.message
        );
      }

      // Install hybrid_browser_toolkit npm dependencies after Python packages are installed
      log.info(
        '[DEPS INSTALL] Installing hybrid_browser_toolkit dependencies...'
      );
      await handleInstallOperations.installHybridBrowserDependencies();

      handleInstallOperations.spawnBabel();

      // Clean up old venvs after successful installation
      log.info('[DEPS INSTALL] Cleaning up old virtual environments...');
      await cleanupOldVenvs(version);
      log.info('[DEPS INSTALL] Old venvs cleanup completed');

      resolve({
        message: 'Dependencies installed successfully',
        success: true,
      });
      return;
    }

    // try mirror install
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    let mirrorInstallSuccess: PromiseReturnType = {
      message: '',
      success: false,
    };
    mirrorInstallSuccess =
      timezone === 'Asia/Shanghai'
        ? await runInstall(proxyArgs, version)
        : await runInstall([], version);

    if (mirrorInstallSuccess.success) {
      // Install terminal base venv (lightweight venv for terminal tasks)
      log.info('[DEPS INSTALL] Installing terminal base venv...');
      const terminalResult = await installTerminalBaseVenv(version);
      if (!terminalResult.success) {
        log.warn(
          '[DEPS INSTALL] Terminal base venv installation failed, but continuing...',
          terminalResult.message
        );
      }

      // Install hybrid_browser_toolkit npm dependencies after Python packages are installed
      log.info(
        '[DEPS INSTALL] Installing hybrid_browser_toolkit dependencies...'
      );
      await handleInstallOperations.installHybridBrowserDependencies();

      handleInstallOperations.spawnBabel('mirror');

      // Clean up old venvs after successful installation
      log.info('[DEPS INSTALL] Cleaning up old virtual environments...');
      await cleanupOldVenvs(version);
      log.info('[DEPS INSTALL] Old venvs cleanup completed');

      resolve({
        message: 'Dependencies installed successfully with mirror',
        success: true,
      });
    } else {
      log.error('Both default and mirror install failed');
      resolve({
        message: 'Both default and mirror install failed',
        success: false,
      });
    }
  });
}
