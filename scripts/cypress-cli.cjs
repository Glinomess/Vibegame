#!/usr/bin/env node
const { spawn } = require('node:child_process');
const path = require('node:path');

const pkgPath = require.resolve('cypress/package.json');
const cliPath = path.join(path.dirname(pkgPath), 'bin', 'cypress');
const args = process.argv.slice(2);

function cleanEnv(extra = {}) {
  const env = { ...process.env, ...extra };
  const blocked = [
    'ELECTRON_RUN_AS_NODE',
    'CYPRESS_INTERNAL_ENV',
    'CYPRESS_RUN_BINARY',
    'NODE_OPTIONS'
  ];
  for (const key of blocked) {
    if (Object.prototype.hasOwnProperty.call(env, key)) {
      delete env[key];
    }
  }
  return env;
}

const child = spawn(process.execPath, [cliPath, ...args], {
  stdio: 'inherit',
  env: cleanEnv(),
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
  console.error(error);
  process.exit(1);
});
