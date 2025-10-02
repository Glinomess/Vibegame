#!/usr/bin/env node
const { spawn } = require('node:child_process');
const path = require('node:path');

const repoRoot = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';

const command = isWindows
  ? {
      file: 'powershell.exe',
      args: ['-NoLogo', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'preflight-dev.ps1')],
    }
  : {
      file: 'bash',
      args: [path.join(__dirname, 'preflight-dev.sh')],
    };

const child = spawn(command.file, command.args, {
  cwd: repoRoot,
  stdio: 'inherit',
  env: process.env,
});

child.on('exit', (code, signal) => {
  if (typeof code === 'number') {
    process.exit(code);
  }
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exit(1);
  }
});

child.on('error', (error) => {
  console.error('[preflight] failed to start:', error.message);
  process.exit(1);
});
