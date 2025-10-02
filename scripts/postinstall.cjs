const { existsSync, readFileSync } = require('node:fs');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const patchFile = path.resolve(__dirname, '..', 'patches', 'hlsjs-typing.patch');
if (!existsSync(patchFile)) {
  process.exit(0);
}

const check = spawnSync('patch', ['--version'], { stdio: 'ignore' });
if (check.error) {
  console.warn('[postinstall] `patch` utility not found, skipping hls.js typing patch');
  process.exit(0);
}

const result = spawnSync('patch', ['-p0'], {
  input: readFileSync(patchFile),
  stdio: 'inherit',
});

if (result.error) {
  console.warn('[postinstall] failed to run patch:', result.error.message);
}

process.exit(0);
