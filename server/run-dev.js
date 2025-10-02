// Simple dev server runner
const { spawn } = require('child_process');
const path = require('path');

console.log('Starting development server...');

// Start the server with ts-node
const server = spawn('npx', ['ts-node', 'src/index.ts'], {
  cwd: path.join(__dirname),
  stdio: 'inherit',
  shell: true
});

server.on('error', (err) => {
  console.error('Failed to start server:', err);
});

server.on('close', (code) => {
  console.log(`Server process exited with code ${code}`);
});

// Handle process termination
process.on('SIGINT', () => {
  console.log('Shutting down server...');
  server.kill('SIGINT');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('Shutting down server...');
  server.kill('SIGTERM');
  process.exit(0);
});

