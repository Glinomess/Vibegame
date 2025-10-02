#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Read package.json to get version
const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const version = packageJson.version;

// Generate release name
const releaseName = `erudit-battle@${version}`;

console.log(`Creating Sentry release: ${releaseName}`);

try {
  // Create release
  execSync(`npx @sentry/cli releases new ${releaseName}`, { stdio: 'inherit' });
  
  // Upload source maps for frontend
  console.log('Uploading frontend source maps...');
  execSync(`npx @sentry/cli releases files ${releaseName} upload-sourcemaps dist --dist frontend`, { stdio: 'inherit' });
  
  // Upload source maps for backend
  console.log('Uploading backend source maps...');
  execSync(`npx @sentry/cli releases files ${releaseName} upload-sourcemaps server/dist --dist backend`, { stdio: 'inherit' });
  
  // Finalize release
  console.log('Finalizing release...');
  execSync(`npx @sentry/cli releases finalize ${releaseName}`, { stdio: 'inherit' });
  
  console.log(`✅ Sentry release ${releaseName} created successfully!`);
  
} catch (error) {
  console.error('❌ Failed to create Sentry release:', error.message);
  process.exit(1);
}
