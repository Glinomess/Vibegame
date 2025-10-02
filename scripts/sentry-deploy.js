#!/usr/bin/env node

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

// Read package.json to get version
const packageJson = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
const version = packageJson.version;

// Generate release name
const releaseName = `erudit-battle@${version}`;

console.log(`Deploying Sentry release: ${releaseName}`);

try {
  // Deploy release
  execSync(`npx @sentry/cli releases deploys ${releaseName} new -e production`, { stdio: 'inherit' });
  
  console.log(`✅ Sentry release ${releaseName} deployed to production!`);
  
} catch (error) {
  console.error('❌ Failed to deploy Sentry release:', error.message);
  process.exit(1);
}
