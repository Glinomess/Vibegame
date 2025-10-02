# Development server with memory limits
Write-Host "Starting development server with memory limits..." -ForegroundColor Green

# Set memory limits
$env:NODE_OPTIONS = "--max-old-space-size=1024"

# Function to start process with memory limit
function Start-WithMemoryLimit {
    param(
        [string]$Name,
        [string]$Command,
        [int]$MemoryLimitMB
    )
    
    $env:NODE_OPTIONS = "--max-old-space-size=$MemoryLimitMB"
    Write-Host "Starting $Name with ${MemoryLimitMB}MB memory limit..." -ForegroundColor Yellow
    
    Start-Process -FilePath "powershell" -ArgumentList "-NoExit", "-Command", "`$env:NODE_OPTIONS='--max-old-space-size=$MemoryLimitMB'; $Command" -WindowStyle Normal
}

# Start client (1GB limit)
Start-WithMemoryLimit -Name "Client" -Command "pnpm vite" -MemoryLimitMB 1024

# Start server (512MB limit)  
Start-WithMemoryLimit -Name "Server" -Command "pnpm -C server dev" -MemoryLimitMB 512

Write-Host "`nBoth servers started with memory limits:" -ForegroundColor Green
Write-Host "- Client: 1GB limit" -ForegroundColor Cyan
Write-Host "- Server: 512MB limit" -ForegroundColor Cyan
Write-Host "`nPress any key to stop all servers..." -ForegroundColor Yellow
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")

# Kill all node processes
Write-Host "Stopping all servers..." -ForegroundColor Red
Get-Process -Name "node" -ErrorAction SilentlyContinue | Stop-Process -Force
Get-Process -Name "powershell" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowTitle -like "*Client*" -or $_.MainWindowTitle -like "*Server*" } | Stop-Process -Force

