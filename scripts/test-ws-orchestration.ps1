# WebSocket Orchestration Resilience Test Script
# Tests the WebSocket orchestration system with reconnection and logging

Write-Host "🚀 Starting WebSocket Orchestration Resilience Tests" -ForegroundColor Green
Write-Host "=" * 60 -ForegroundColor Cyan

# Check if Node.js is available
try {
    $nodeVersion = node --version
    Write-Host "✅ Node.js version: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Node.js not found. Please install Node.js to run the tests." -ForegroundColor Red
    exit 1
}

# Check if the test file exists
$testFile = "test-ws-orchestration-resilience.js"
if (-not (Test-Path $testFile)) {
    Write-Host "❌ Test file not found: $testFile" -ForegroundColor Red
    exit 1
}

# Check if server is running
Write-Host "🔍 Checking if server is running..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3000" -Method GET -TimeoutSec 5 -ErrorAction Stop
    Write-Host "✅ Server is running on port 3000" -ForegroundColor Green
} catch {
    Write-Host "❌ Server is not running on port 3000. Please start the server first." -ForegroundColor Red
    Write-Host "   Run: npm run dev" -ForegroundColor Yellow
    exit 1
}

# Install socket.io-client if not already installed
Write-Host "📦 Checking dependencies..." -ForegroundColor Yellow
try {
    $packageJson = Get-Content "package.json" | ConvertFrom-Json
    if (-not $packageJson.dependencies."socket.io-client") {
        Write-Host "📥 Installing socket.io-client..." -ForegroundColor Yellow
        npm install socket.io-client
    } else {
        Write-Host "✅ socket.io-client is already installed" -ForegroundColor Green
    }
} catch {
    Write-Host "⚠️  Could not check dependencies, continuing..." -ForegroundColor Yellow
}

# Run the test
Write-Host "🧪 Running WebSocket orchestration tests..." -ForegroundColor Yellow
Write-Host ""

try {
    node $testFile
    $exitCode = $LASTEXITCODE
    
    if ($exitCode -eq 0) {
        Write-Host ""
        Write-Host "🎉 All tests completed successfully!" -ForegroundColor Green
    } else {
        Write-Host ""
        Write-Host "⚠️  Some tests failed. Check the output above for details." -ForegroundColor Yellow
    }
    
    exit $exitCode
} catch {
    Write-Host "💥 Error running tests: $_" -ForegroundColor Red
    exit 1
}
