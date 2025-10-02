# Smoke Tests Script
param(
    [string]$Environment = "staging",
    [string]$BaseUrl = "",
    [switch]$Verbose = $false
)

Write-Host "🧪 Running smoke tests for $Environment environment..." -ForegroundColor Yellow

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Error "❌ Please run this script from the project root directory"
    exit 1
}

# Determine base URL based on environment
if ($BaseUrl -eq "") {
    $BaseUrl = if ($Environment -eq "production") { "http://localhost:3000" } else { "http://localhost:3001" }
}

Write-Host "🌐 Testing against: $BaseUrl" -ForegroundColor Cyan

# Set environment variable for Cypress
$env:CYPRESS_BASE_URL = $BaseUrl

# Run smoke tests
Write-Host "🧪 Running smoke tests..." -ForegroundColor Yellow
npx cypress run --spec "cypress/e2e/smoke.cy.js" --headless

if ($LASTEXITCODE -ne 0) {
    Write-Error "❌ Smoke tests failed"
    exit 1
}

Write-Host "✅ Smoke tests passed!" -ForegroundColor Green
Write-Host "🌐 Environment: $Environment" -ForegroundColor Cyan
Write-Host "📊 Base URL: $BaseUrl" -ForegroundColor Cyan
