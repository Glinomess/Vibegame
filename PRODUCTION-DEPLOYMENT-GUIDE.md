# Production Deployment Guide

## Overview

This guide provides comprehensive instructions for deploying the Erudit Battle application to production with full CI/CD pipeline, monitoring, and rollback capabilities.

## CI/CD Pipeline Workflow

```
build → unit → e2e(docker) → deploy staging → smoke → manual approve → prod
```

### Pipeline Steps

1. **Build** - Compile and build the application
2. **Unit Tests** - Run unit test suite
3. **E2E Tests (Docker)** - Run end-to-end tests in containerized environment
4. **Deploy Staging** - Deploy to staging environment
5. **Smoke Tests** - Run smoke tests on staging
6. **Manual Approval** - Human approval for production deployment
7. **Deploy Production** - Deploy to production environment

## Quick Start

### Full Production Deployment
```bash
# Complete production deployment pipeline
pnpm deploy:production

# Or with auto-approval (use with caution)
pnpm deploy:production:auto
```

### Step-by-Step Deployment
```bash
# 1. Build and test
pnpm build
pnpm test
pnpm e2e:run:docker

# 2. Deploy to staging
pnpm deploy:staging

# 3. Verify staging
pnpm cypress:smoke --base-url http://localhost:3001

# 4. Deploy to production
pnpm deploy:production
```

## Detailed Procedures

### 1. Pre-Deployment Checklist

Before starting any deployment, ensure:

- [ ] Docker is running
- [ ] All dependencies are installed (`pnpm install`)
- [ ] Environment variables are configured
- [ ] Database and Redis are accessible
- [ ] All tests pass locally

### 2. Production Deployment Script

The main production deployment script (`scripts/production-deployment.ps1`) handles:

- **Build Process**: Compiles the application
- **Testing**: Runs unit and E2E tests
- **Staging Deployment**: Deploys to staging environment
- **Health Checks**: Verifies staging is healthy
- **Smoke Tests**: Runs smoke tests on staging
- **Manual Approval**: Requires human approval for production
- **Production Deployment**: Deploys to production
- **Post-Deployment Monitoring**: Starts 48-hour enhanced monitoring

#### Script Parameters

```powershell
# Basic deployment
.\scripts\production-deployment.ps1

# With custom version
.\scripts\production-deployment.ps1 -Version "v1.2.3"

# Skip tests (not recommended)
.\scripts\production-deployment.ps1 -SkipTests

# Skip E2E tests
.\scripts\production-deployment.ps1 -SkipE2E

# Skip staging deployment
.\scripts\production-deployment.ps1 -SkipStaging

# Force deployment (bypass safety checks)
.\scripts\production-deployment.ps1 -Force

# Auto-approve (bypass manual approval)
.\scripts\production-deployment.ps1 -AutoApprove
```

### 3. Staging Deployment

Staging deployment is automatically handled by the production script, but can be run independently:

```bash
# Deploy to staging only
pnpm deploy:staging

# Verify staging
curl http://localhost:3001/api/health
pnpm cypress:smoke --base-url http://localhost:3001
```

### 4. Production Deployment

```bash
# Full production deployment
pnpm deploy:production

# Verify production
curl http://localhost:3000/api/health
pnpm cypress:smoke --base-url http://localhost:3000
```

## Rollback Procedures

### Quick Rollback (< 2 minutes)

```bash
# Emergency rollback
pnpm rollback:production:emergency

# Standard rollback
pnpm rollback:production
```

### Enhanced Rollback Script

The enhanced rollback script (`scripts/rollback.ps1`) provides:

- **Comprehensive Backup**: Creates full backup before rollback
- **Multiple Rollback Options**: Previous version or specific version
- **Health Verification**: Ensures rollback is successful
- **Smoke Testing**: Validates rollback with smoke tests
- **Emergency Mode**: Fast rollback for critical issues

#### Rollback Parameters

```powershell
# Rollback to previous version
.\scripts\rollback.ps1 -Environment production

# Rollback to specific version
.\scripts\rollback.ps1 -Environment production -Version "v1.2.2"

# Emergency rollback (skip safety checks)
.\scripts\rollback.ps1 -Environment production -Emergency

# Dry run (see what would happen)
.\scripts\rollback.ps1 -Environment production -DryRun

# Skip tests during rollback
.\scripts\rollback.ps1 -Environment production -SkipTests
```

## Hotfix Procedures

### Emergency Hotfix

For critical issues requiring immediate deployment:

```bash
# Emergency hotfix
pnpm hotfix:emergency

# Or with specific branch
powershell -File scripts/hotfix-procedures.ps1 -Emergency -HotfixBranch hotfix/critical-fix
```

### Standard Hotfix

For non-critical fixes:

```bash
# Standard hotfix
pnpm hotfix:standard

# Or with specific branch
powershell -File scripts/hotfix-procedures.ps1 -HotfixBranch hotfix/feature-fix
```

### Hotfix Script Features

The hotfix script (`scripts/hotfix-procedures.ps1`) provides:

- **Expedited Testing**: Runs only critical tests
- **Branch Validation**: Ensures hotfix branch exists
- **Staging Verification**: Optional staging deployment
- **Emergency Mode**: Bypasses safety checks for critical fixes
- **Comprehensive Logging**: Detailed logs for troubleshooting

## Post-Release Monitoring

### 48-Hour Enhanced Monitoring

After production deployment, enhanced monitoring runs for 48 hours:

```bash
# Start 48-hour monitoring
pnpm monitor:post-release

# Custom duration
pnpm monitor:post-release:24h  # 24 hours
pnpm monitor:post-release:72h  # 72 hours
```

### Monitoring Features

The post-release monitoring script (`scripts/post-release-monitoring.ps1`) provides:

- **Health Checks**: Continuous API health monitoring
- **Performance Monitoring**: Response time tracking
- **Resource Monitoring**: Memory and disk usage
- **Database Monitoring**: Database and Redis health
- **Container Monitoring**: Docker container status
- **Automated Alerts**: Critical issue notifications
- **Smoke Testing**: Periodic automated smoke tests
- **Comprehensive Reporting**: Detailed monitoring reports

### Monitoring Commands

```bash
# Check service status
docker-compose ps

# View application logs
docker-compose logs -f app

# View database logs
docker-compose logs -f postgres

# View Redis logs
docker-compose logs -f redis

# Check resource usage
docker stats

# Health check
curl -f http://localhost:3000/api/health
```

## Smoke Tests

### Comprehensive Smoke Test Suite

The enhanced smoke tests (`cypress/e2e/smoke.cy.js`) verify:

- **Basic Application Health**: Page loading, navigation
- **API Health Checks**: Health endpoints, response times
- **WebSocket Connectivity**: Real-time communication
- **Database Connectivity**: Database and Redis connections
- **Game Functionality**: Core game features
- **Media Features**: Media upload and playback
- **Security Headers**: Proper security configuration
- **Performance Checks**: Load times and performance metrics
- **Error Handling**: Graceful error handling
- **Accessibility**: Basic accessibility compliance

### Running Smoke Tests

```bash
# Run smoke tests on production
pnpm cypress:smoke --base-url http://localhost:3000

# Run smoke tests on staging
pnpm cypress:smoke --base-url http://localhost:3001

# Run with specific environment
CYPRESS_BASE_URL=http://localhost:3000 pnpm cypress:smoke
```

## Environment Configuration

### Production Environment

- **Port**: 3000
- **Database**: erudit-postgres
- **Redis**: erudit-redis
- **Compose File**: docker-compose.yml

### Staging Environment

- **Port**: 3001
- **Database**: erudit-postgres-staging
- **Redis**: erudit-redis-staging
- **Compose File**: docker-compose.staging.yml

## Troubleshooting

### Common Issues

1. **Docker not running**
   ```bash
   # Start Docker Desktop
   # Or check Docker status
   docker version
   ```

2. **Port conflicts**
   ```bash
   # Check port usage
   netstat -an | findstr :3000
   netstat -an | findstr :3001
   ```

3. **Database connection issues**
   ```bash
   # Check database container
   docker-compose ps postgres
   docker-compose logs postgres
   ```

4. **Redis connection issues**
   ```bash
   # Check Redis container
   docker-compose ps redis
   docker-compose logs redis
   ```

### Log Files

- **Deployment Logs**: `deployment-logs/production_YYYYMMDD_HHMMSS.log`
- **Rollback Logs**: `rollback-logs/rollback_YYYYMMDD_HHMMSS.log`
- **Hotfix Logs**: `hotfix-logs/hotfix_YYYYMMDD_HHMMSS.log`
- **Monitoring Logs**: `monitoring-logs/post-release_YYYYMMDD_HHMMSS.log`

### Backup Locations

- **Production Backups**: `backups/production_YYYYMMDD_HHMMSS/`
- **Rollback Backups**: `backups/rollback_YYYYMMDD_HHMMSS/`
- **Hotfix Backups**: `backups/hotfix_YYYYMMDD_HHMMSS/`

## Security Considerations

### Pre-Deployment Security

- [ ] No hardcoded secrets in code
- [ ] Dependencies updated and scanned
- [ ] Security headers configured
- [ ] Access controls properly implemented

### Post-Deployment Security

- [ ] Monitor for security alerts
- [ ] Verify security headers
- [ ] Check for unauthorized access
- [ ] Review access logs

## Performance Considerations

### Pre-Deployment Performance

- [ ] Load tests pass
- [ ] Response times within limits
- [ ] Memory usage optimized
- [ ] Database queries optimized

### Post-Deployment Performance

- [ ] Monitor response times
- [ ] Track resource usage
- [ ] Monitor database performance
- [ ] Check for memory leaks

## Best Practices

### Deployment Best Practices

1. **Always test on staging first**
2. **Never skip critical tests**
3. **Have rollback plan ready**
4. **Monitor immediately after deployment**
5. **Document all deployments**

### Rollback Best Practices

1. **Test rollback procedures regularly**
2. **Keep rollback time minimal**
3. **Verify rollback success**
4. **Communicate rollback to team**

### Monitoring Best Practices

1. **Set appropriate alert thresholds**
2. **Monitor key metrics continuously**
3. **Respond to alerts quickly**
4. **Review monitoring reports regularly**

## Emergency Procedures

### Critical Issues

1. **Immediate Response** (< 5 minutes)
   - Acknowledge the issue
   - Assess impact
   - Start rollback if necessary

2. **Resolution** (< 15 minutes)
   - Implement fix or rollback
   - Verify resolution
   - Monitor for recurrence

3. **Communication**
   - Notify stakeholders
   - Update status page
   - Document incident

### Emergency Contacts

- **Primary**: DevOps Team Lead
- **Secondary**: Senior Developer
- **Escalation**: CTO

## Success Metrics

### Deployment Success

- **Deployment Time**: < 15 minutes
- **Rollback Time**: < 5 minutes
- **Zero Downtime**: Seamless deployment
- **Test Coverage**: > 80%

### Production Stability

- **Uptime**: > 99.9%
- **Response Time**: < 2 seconds (95th percentile)
- **Error Rate**: < 0.1%
- **Incident Response**: < 5 minutes

---

**Last Updated**: $(Get-Date -Format 'yyyy-MM-dd')
**Version**: 1.0
**Next Review**: $(Get-Date -AddDays 30 -Format 'yyyy-MM-dd')
