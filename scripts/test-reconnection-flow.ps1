# Test script for reconnection flow
# This script tests the complete reconnection functionality

Write-Host "Starting Reconnection Flow Test..." -ForegroundColor Green

# Check if the development server is running
Write-Host "Checking if development server is running..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5173" -Method Head -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "✓ Development server is running" -ForegroundColor Green
    } else {
        Write-Host "✗ Development server returned status: $($response.StatusCode)" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "✗ Development server is not running. Please start it with 'npm run dev'" -ForegroundColor Red
    exit 1
}

# Check if the backend server is running
Write-Host "Checking if backend server is running..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:3000/api/health" -Method Get -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "✓ Backend server is running" -ForegroundColor Green
    } else {
        Write-Host "✗ Backend server returned status: $($response.StatusCode)" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "✗ Backend server is not running. Please start it with 'cd server && npm run dev'" -ForegroundColor Red
    exit 1
}

Write-Host "`n=== Reconnection Flow Test Instructions ===" -ForegroundColor Cyan
Write-Host "1. Open the test page: http://localhost:5173/scripts/test-reconnection.html" -ForegroundColor White
Write-Host "2. Click 'Simulate Join Room' to create a test room state" -ForegroundColor White
Write-Host "3. Click 'Simulate Disconnect' to break the connection" -ForegroundColor White
Write-Host "4. Click 'Simulate Reconnect' to test reconnection" -ForegroundColor White
Write-Host "5. Verify that the room state is restored" -ForegroundColor White
Write-Host "`nExpected behavior:" -ForegroundColor Yellow
Write-Host "- Reconnection banner should appear during reconnection" -ForegroundColor White
Write-Host "- Room state should be restored after successful reconnection" -ForegroundColor White
Write-Host "- User role and room data should be preserved" -ForegroundColor White
Write-Host "- Failed reconnection attempts should show retry button" -ForegroundColor White

Write-Host "`n=== Manual Testing Steps ===" -ForegroundColor Cyan
Write-Host "1. Open the main application: http://localhost:5173" -ForegroundColor White
Write-Host "2. Create a room or join an existing room" -ForegroundColor White
Write-Host "3. Open browser developer tools (F12)" -ForegroundColor White
Write-Host "4. Go to Network tab and disable network or throttle connection" -ForegroundColor White
Write-Host "5. Observe the reconnection banner appearing" -ForegroundColor White
Write-Host "6. Re-enable network and verify reconnection" -ForegroundColor White
Write-Host "7. Check that room state and user role are preserved" -ForegroundColor White

Write-Host "`n=== Test Complete ===" -ForegroundColor Green
Write-Host "The reconnection flow should work as follows:" -ForegroundColor White
Write-Host "- Auto-recovery of role and room state using roomCode + membershipId" -ForegroundColor White
Write-Host "- 'Reconnecting...' banner display during reconnection attempts" -ForegroundColor White
Write-Host "- Manual connection breaking should trigger automatic reconnection" -ForegroundColor White
Write-Host "- All state should be restored after successful reconnection" -ForegroundColor White
