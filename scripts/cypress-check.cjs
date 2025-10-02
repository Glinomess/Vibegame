#!/usr/bin/env node
const { spawn, spawnSync } = require('node:child_process');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..');
const cliScript = path.resolve(__dirname, 'cypress-cli.cjs');
const diagnoseScript = path.resolve(__dirname, 'diagnose-cypress.ps1');
const smokeSpec = process.env.CYPRESS_SMOKE_SPEC || path.join('cypress', 'e2e', 'smoke.cy.js');
const baseUrl = process.env.CYPRESS_BASE_URL || 'http://localhost:5173';
const baseUrlObject = new URL(baseUrl);
const defaultPort = String(process.env.CYPRESS_DEV_PORT || baseUrlObject.port || 5173);
const shouldStartServer = process.env.CYPRESS_SKIP_SERVER !== '1';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: 'inherit',
      ...options,
    });

    child.on('error', reject);
    child.on('exit', (code, signal) => {
      if (typeof code === 'number') {
        if (code === 0) {
          resolve();
        } else {
          reject(new Error(`${command} exited with code ${code}`));
        }
      } else if (signal) {
        reject(new Error(`${command} exited due to signal ${signal}`));
      } else {
        resolve();
      }
    });
  });
}

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  const blocked = [
    'ELECTRON_RUN_AS_NODE',
    'CYPRESS_INTERNAL_ENV',
    'CYPRESS_RUN_BINARY',
    'NODE_OPTIONS',
  ];
  for (const key of blocked) {
    if (Object.prototype.hasOwnProperty.call(env, key)) {
      delete env[key];
    }
  }
  return env;
}

function hasPowerShell() {
  if (process.platform !== 'win32') {
    return false;
  }
  const result = spawnSync('powershell.exe', ['-NoLogo', '-NoProfile', '-Command', 'exit 0'], {
    stdio: 'ignore',
  });
  return result.status === 0;
}

async function waitForServer(url, child, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) {
      throw new Error(`dev server exited with code ${child.exitCode}`);
    }
    try {
      const response = await fetch(url, { method: 'GET' });
      if (response.ok || response.status === 404) {
        return;
      }
    } catch (error) {
      // retry
    }
    await sleep(1000);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function isServerRunning(url) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const response = await fetch(url, { method: 'GET', signal: controller.signal });
    clearTimeout(timer);
    return response.ok || response.status === 404;
  } catch (error) {
    return false;
  }
}

async function startDevServer() {
  if (!shouldStartServer) {
    return null;
  }

  const baseCheckUrl = baseUrl;
  if (await isServerRunning(baseCheckUrl)) {
    return null;
  }

  const pnpmCmd = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const args = ['dev', '--', '--port', defaultPort];
  const child = spawn(pnpmCmd, args, {
    cwd: rootDir,
    stdio: process.env.CYPRESS_QUIET_DEV === '1' ? 'ignore' : 'inherit',
    env: cleanEnv({ PORT: defaultPort }),
  });

  try {
    await waitForServer(baseCheckUrl, child);
  } catch (error) {
    child.kill();
    throw error;
  }

  return child;
}

async function stopDevServer(child) {
  if (!child) {
    return;
  }
  if (child.exitCode !== null) {
    return;
  }
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null) {
        child.kill('SIGKILL');
      }
    }, 5000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill('SIGTERM');
  });
}

(async () => {
  const shouldDiagnose = process.platform === 'win32' && !process.env.CYPRESS_SKIP_DIAGNOSE && hasPowerShell();
  const shouldSmoke = !process.env.CYPRESS_SKIP_SMOKE;

  if (process.platform === 'win32' && !hasPowerShell()) {
    console.warn('[cypress-check] PowerShell not found, skipping diagnostics step.');
  }

  let devProcess = null;

  try {
    devProcess = await startDevServer();

    if (shouldDiagnose) {
      await run('powershell.exe', [
        '-NoLogo',
        '-NoProfile',
        '-ExecutionPolicy',
        'Bypass',
        '-File',
        diagnoseScript,
        '-SkipNpx',
      ], { cwd: rootDir, env: cleanEnv() });
    }

    await run(process.execPath, [cliScript, 'verify'], {
      cwd: rootDir,
      env: cleanEnv({ DEBUG: 'cypress:cli' }),
    });

    if (shouldSmoke) {
      await run(process.execPath, [
        cliScript,
        'run',
        '--browser',
        process.env.CYPRESS_SMOKE_BROWSER || 'chrome',
        '--headless',
        '--spec',
        smokeSpec,
      ], {
        cwd: rootDir,
        env: cleanEnv({ CYPRESS_BASE_URL: baseUrl }),
      });
    }
  } finally {
    await stopDevServer(devProcess);
  }
})()
  .catch((error) => {
    console.error('[cypress-check] failed:', error.message);
    process.exit(1);
  });
