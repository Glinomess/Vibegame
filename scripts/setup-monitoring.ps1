# Setup Monitoring and Observability Script
param(
    [string]$Environment = "development",
    [switch]$SkipSentry = $false,
    [switch]$SkipAnalytics = $false,
    [switch]$SkipAlerts = $false,
    [switch]$Help = $false
)

if ($Help) {
    Write-Host "Erudit Battle - Monitoring Setup Script" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Usage: .\scripts\setup-monitoring.ps1 [options]" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "Options:" -ForegroundColor Green
    Write-Host "  -Environment <env>    Environment (development/staging/production) [default: development]"
    Write-Host "  -SkipSentry          Skip Sentry configuration"
    Write-Host "  -SkipAnalytics       Skip analytics configuration"
    Write-Host "  -SkipAlerts          Skip alerting configuration"
    Write-Host "  -Help                Show this help message"
    Write-Host ""
    Write-Host "Examples:" -ForegroundColor Cyan
    Write-Host "  .\scripts\setup-monitoring.ps1 -Environment production"
    Write-Host "  .\scripts\setup-monitoring.ps1 -SkipSentry -SkipAlerts"
    Write-Host ""
    exit 0
}

Write-Host "🔧 Setting up Erudit Battle Monitoring and Observability..." -ForegroundColor Yellow
Write-Host "Environment: $Environment" -ForegroundColor Cyan

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Error "❌ Please run this script from the project root directory"
    exit 1
}

# Check if .env file exists
if (-not (Test-Path ".env")) {
    Write-Host "📝 Creating .env file from template..." -ForegroundColor Yellow
    Copy-Item "env.example" ".env"
    Write-Host "✅ .env file created. Please edit it with your configuration." -ForegroundColor Green
}

# Sentry Configuration
if (-not $SkipSentry) {
    Write-Host ""
    Write-Host "🔍 Sentry Configuration" -ForegroundColor Yellow
    Write-Host "1. Go to https://sentry.io and create a new project" -ForegroundColor White
    Write-Host "2. Get your DSN from the project settings" -ForegroundColor White
    Write-Host "3. Update the following variables in your .env file:" -ForegroundColor White
    Write-Host "   - VITE_SENTRY_DSN (frontend)" -ForegroundColor Gray
    Write-Host "   - SENTRY_DSN (backend)" -ForegroundColor Gray
    Write-Host "   - SENTRY_ORG" -ForegroundColor Gray
    Write-Host "   - SENTRY_PROJECT" -ForegroundColor Gray
    Write-Host "   - SENTRY_AUTH_TOKEN" -ForegroundColor Gray
    Write-Host ""
    Write-Host "4. For production, ensure source maps are uploaded:" -ForegroundColor White
    Write-Host "   pnpm run build:sentry" -ForegroundColor Cyan
}

# Analytics Configuration
if (-not $SkipAnalytics) {
    Write-Host ""
    Write-Host "📊 Analytics Configuration" -ForegroundColor Yellow
    Write-Host "1. PostHog Setup:" -ForegroundColor White
    Write-Host "   - Go to https://app.posthog.com" -ForegroundColor Gray
    Write-Host "   - Create a new project" -ForegroundColor Gray
    Write-Host "   - Get your project API key" -ForegroundColor Gray
    Write-Host "   - Update VITE_POSTHOG_KEY and POSTHOG_KEY in .env" -ForegroundColor Gray
    Write-Host ""
    Write-Host "2. Google Analytics 4 Setup:" -ForegroundColor White
    Write-Host "   - Go to https://analytics.google.com" -ForegroundColor Gray
    Write-Host "   - Create a new GA4 property" -ForegroundColor Gray
    Write-Host "   - Get your Measurement ID (G-XXXXXXXXXX)" -ForegroundColor Gray
    Write-Host "   - Update VITE_GA4_MEASUREMENT_ID in .env" -ForegroundColor Gray
}

# Alerting Configuration
if (-not $SkipAlerts) {
    Write-Host ""
    Write-Host "🚨 Alerting Configuration" -ForegroundColor Yellow
    Write-Host "1. Slack Webhook Setup:" -ForegroundColor White
    Write-Host "   - Go to https://api.slack.com/apps" -ForegroundColor Gray
    Write-Host "   - Create a new app or use existing" -ForegroundColor Gray
    Write-Host "   - Add Incoming Webhooks feature" -ForegroundColor Gray
    Write-Host "   - Create webhook for your channel" -ForegroundColor Gray
    Write-Host "   - Update SLACK_WEBHOOK_URL in .env" -ForegroundColor Gray
    Write-Host ""
    Write-Host "2. Email Configuration (Optional):" -ForegroundColor White
    Write-Host "   - Configure SMTP settings" -ForegroundColor Gray
    Write-Host "   - Update EMAIL_CONFIG in .env with JSON configuration" -ForegroundColor Gray
}

# Test Configuration
Write-Host ""
Write-Host "🧪 Testing Configuration" -ForegroundColor Yellow
Write-Host "1. Start the development server:" -ForegroundColor White
Write-Host "   pnpm dev" -ForegroundColor Cyan
Write-Host ""
Write-Host "2. Test the monitoring dashboard:" -ForegroundColor White
Write-Host "   - Navigate to http://localhost:5173/monitoring" -ForegroundColor Gray
Write-Host "   - Check SLO status and metrics" -ForegroundColor Gray
Write-Host "   - Send a test alert" -ForegroundColor Gray
Write-Host ""
Write-Host "3. Test Sentry integration:" -ForegroundColor White
Write-Host "   - Trigger an error in the application" -ForegroundColor Gray
Write-Host "   - Check Sentry dashboard for error reports" -ForegroundColor Gray
Write-Host "   - Verify roomId and roundType tags are present" -ForegroundColor Gray

# SLO Thresholds
Write-Host ""
Write-Host "🎯 SLO Thresholds Configured" -ForegroundColor Yellow
Write-Host "• Media Start Skew P95: >120ms" -ForegroundColor White
Write-Host "• Error Rate: >1%" -ForegroundColor White
Write-Host "• HTTP 5xx Rate: >0.5%" -ForegroundColor White
Write-Host ""
Write-Host "These thresholds can be adjusted in server/src/services/monitoring.ts" -ForegroundColor Gray

# Monitoring Endpoints
Write-Host ""
Write-Host "📡 Monitoring API Endpoints" -ForegroundColor Yellow
Write-Host "• GET /api/monitoring/slo-status - Current SLO status" -ForegroundColor White
Write-Host "• GET /api/monitoring/dashboard - Dashboard metrics" -ForegroundColor White
Write-Host "• GET /api/monitoring/health - Health check" -ForegroundColor White
Write-Host "• POST /api/monitoring/send-test-alert - Send test alert" -ForegroundColor White

Write-Host ""
Write-Host "✅ Monitoring setup complete!" -ForegroundColor Green
Write-Host "Please configure the required environment variables and restart the application." -ForegroundColor Yellow
