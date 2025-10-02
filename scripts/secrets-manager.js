#!/usr/bin/env node

/**
 * Secrets Management Utility
 * 
 * This script helps manage secrets for the Erudit Battle application.
 * It can generate secure secrets, validate configuration, and provide
 * guidance for secure secret management.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ANSI color codes for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function generateSecureSecret(length = 64) {
  return crypto.randomBytes(length).toString('hex');
}

function generateJWTSecret() {
  return generateSecureSecret(64);
}

function generateEncryptionKey() {
  return generateSecureSecret(32);
}

function generateDatabasePassword() {
  return generateSecureSecret(32);
}

function validateEnvFile(envPath) {
  if (!fs.existsSync(envPath)) {
    log(`❌ Environment file not found: ${envPath}`, 'red');
    return false;
  }

  const envContent = fs.readFileSync(envPath, 'utf8');
  const lines = envContent.split('\n');
  const secrets = {};

  // Parse environment variables
  lines.forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const [key, ...valueParts] = trimmed.split('=');
      if (key && valueParts.length > 0) {
        secrets[key.trim()] = valueParts.join('=').trim();
      }
    }
  });

  // Check for required secrets
  const requiredSecrets = [
    'DATABASE_URL',
    'REDIS_URL',
    'AWS_ACCESS_KEY_ID',
    'AWS_SECRET_ACCESS_KEY',
    'S3_BUCKET_NAME',
    'JWT_SECRET',
    'ENCRYPTION_KEY',
    'CORS_ORIGIN',
  ];

  const missing = requiredSecrets.filter(key => !secrets[key]);
  
  if (missing.length > 0) {
    log(`❌ Missing required secrets: ${missing.join(', ')}`, 'red');
    return false;
  }

  // Check secret strength
  const weakSecrets = [];
  
  if (secrets.JWT_SECRET && secrets.JWT_SECRET.length < 32) {
    weakSecrets.push('JWT_SECRET (too short, minimum 32 characters)');
  }
  
  if (secrets.ENCRYPTION_KEY && secrets.ENCRYPTION_KEY.length < 32) {
    weakSecrets.push('ENCRYPTION_KEY (too short, minimum 32 characters)');
  }

  if (weakSecrets.length > 0) {
    log(`⚠️  Weak secrets detected:`, 'yellow');
    weakSecrets.forEach(secret => log(`   - ${secret}`, 'yellow'));
  }

  log(`✅ Environment file validation completed`, 'green');
  return true;
}

function generateEnvFile(outputPath) {
  const envTemplate = `# ===========================================
# ERUDIT BATTLE - GENERATED ENVIRONMENT FILE
# ===========================================
# Generated on: ${new Date().toISOString()}
# WARNING: This file contains sensitive information!
# NEVER commit this file to version control

# ===========================================
# CORE APPLICATION SETTINGS
# ===========================================
NODE_ENV=development
PORT=3001

# ===========================================
# DATABASE CONFIGURATION
# ===========================================
DATABASE_URL=postgresql://erudit:${generateDatabasePassword()}@localhost:5432/erudit

# ===========================================
# REDIS CONFIGURATION
# ===========================================
REDIS_URL=redis://localhost:6379

# ===========================================
# AWS S3 CONFIGURATION
# ===========================================
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key_here
AWS_SECRET_ACCESS_KEY=your_secret_key_here
S3_BUCKET_NAME=erudit-battle-media

# ===========================================
# SECURITY CONFIGURATION
# ===========================================
JWT_SECRET=${generateJWTSecret()}
ENCRYPTION_KEY=${generateEncryptionKey()}
CORS_ORIGIN=http://localhost:5173,https://yourdomain.com

# ===========================================
# MEDIA STORAGE CONFIGURATION
# ===========================================
MEDIA_BASE_URL=http://localhost:3001/media
MAX_FILE_SIZE=104857600
TEMP_DIR=./temp
MEDIA_DIR=./media

# ===========================================
# SENTRY ERROR TRACKING
# ===========================================
VITE_SENTRY_DSN=https://your-dsn@sentry.io/project-id
SENTRY_DSN=https://your-dsn@sentry.io/project-id
SENTRY_ORG=your-org
SENTRY_PROJECT=erudit-battle
SENTRY_AUTH_TOKEN=your-sentry-auth-token

# ===========================================
# ANALYTICS CONFIGURATION
# ===========================================
VITE_POSTHOG_KEY=your-posthog-project-key
POSTHOG_KEY=your-posthog-project-key
POSTHOG_HOST=https://app.posthog.com

# ===========================================
# FEATURE FLAGS
# ===========================================
FEATURE_MEDIA_ROUNDS=true
FEATURE_ANALYTICS=true
FEATURE_SENTRY=true

# ===========================================
# GDPR/PRIVACY CONFIGURATION
# ===========================================
LOG_RETENTION_DAYS=30
USER_DATA_RETENTION_DAYS=365
ANONYMIZE_LOGS=true
`;

  fs.writeFileSync(outputPath, envTemplate);
  log(`✅ Generated environment file: ${outputPath}`, 'green');
}

function showSecurityGuidelines() {
  log(`
${colors.bright}🔒 SECURITY GUIDELINES FOR SECRETS MANAGEMENT${colors.reset}

${colors.cyan}1. SECRET GENERATION:${colors.reset}
   - Use cryptographically secure random generators
   - Minimum 32 characters for JWT secrets
   - Minimum 32 characters for encryption keys
   - Use different secrets for different environments

${colors.cyan}2. SECRET STORAGE:${colors.reset}
   - NEVER commit .env files to version control
   - Use environment variables in production
   - Consider using secret management services (AWS Secrets Manager, HashiCorp Vault)
   - Rotate secrets regularly (every 90 days)

${colors.cyan}3. SECRET DISTRIBUTION:${colors.reset}
   - Use secure channels for sharing secrets
   - Implement least privilege access
   - Monitor secret access and usage
   - Use different secrets for different team members

${colors.cyan}4. PRODUCTION DEPLOYMENT:${colors.reset}
   - Use container orchestration secrets (Kubernetes secrets, Docker secrets)
   - Implement secret rotation mechanisms
   - Monitor for secret exposure in logs
   - Use hardware security modules (HSM) for critical secrets

${colors.cyan}5. DEVELOPMENT:${colors.reset}
   - Use .env files for local development
   - Never use production secrets in development
   - Use mock services when possible
   - Implement secret scanning in CI/CD

${colors.yellow}⚠️  WARNING: The generated secrets are for development only!
   Generate new secrets for production deployment.${colors.reset}
`);
}

function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  log(`${colors.bright}🔐 Erudit Battle Secrets Manager${colors.reset}\n`);

  switch (command) {
    case 'generate':
      const outputPath = args[1] || '.env';
      generateEnvFile(outputPath);
      showSecurityGuidelines();
      break;

    case 'validate':
      const envPath = args[1] || '.env';
      validateEnvFile(envPath);
      break;

    case 'guidelines':
      showSecurityGuidelines();
      break;

    case 'help':
    default:
      log(`${colors.cyan}Usage:${colors.reset}
  node scripts/secrets-manager.js <command> [options]

${colors.cyan}Commands:${colors.reset}
  generate [output-file]  Generate a new .env file with secure secrets
  validate [env-file]     Validate an existing .env file
  guidelines              Show security guidelines
  help                    Show this help message

${colors.cyan}Examples:${colors.reset}
  node scripts/secrets-manager.js generate
  node scripts/secrets-manager.js generate .env.local
  node scripts/secrets-manager.js validate .env
  node scripts/secrets-manager.js guidelines
`);
      break;
  }
}

if (require.main === module) {
  main();
}

module.exports = {
  generateSecureSecret,
  generateJWTSecret,
  generateEncryptionKey,
  generateDatabasePassword,
  validateEnvFile,
  generateEnvFile,
};
