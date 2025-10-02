# Quick Memory Profiling Script
# Usage: .\scripts\quick-memory-profile.ps1 -Duration 60 -Service both

param(
    [Parameter(Mandatory=$false)]
    [int]$Duration = 60,
    
    [Parameter(Mandatory=$false)]
    [ValidateSet("client", "server", "both")]
    [string]$Service = "both",
    
    [Parameter(Mandatory=$false)]
    [string]$OutputDir = "memory-dumps"
)

$ErrorActionPreference = "Stop"

Write-Host "🚀 Quick Memory Profiling for Erudit Battle" -ForegroundColor Green
Write-Host "Duration: $Duration seconds" -ForegroundColor Yellow
Write-Host "Service: $Service" -ForegroundColor Yellow
Write-Host "Output: $OutputDir" -ForegroundColor Yellow
Write-Host ""

# Create output directory
if (!(Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

# Function to start service with profiling
function Start-ServiceWithProfiling {
    param([string]$ServiceName, [int]$Port)
    
    Write-Host "Starting $ServiceName with memory profiling..." -ForegroundColor Cyan
    
    $nodeArgs = @(
        "--inspect=$Port",
        "--max-old-space-size=512",
        "--heapsnapshot-signal=SIGUSR2",
        "--trace-gc"
    )
    
    if ($ServiceName -eq "client") {
        $nodeArgs += @("node_modules/.bin/vite", "--host", "0.0.0.0")
    } else {
        $nodeArgs += @("server/dist/index.js")
    }
    
    $process = Start-Process -FilePath "node" -ArgumentList $nodeArgs -PassThru -WindowStyle Hidden
    $process.Id | Out-File -FilePath "$OutputDir/$ServiceName.pid" -Encoding ASCII
    
    Write-Host "$ServiceName started with PID: $($process.Id)" -ForegroundColor Green
    return $process
}

# Function to take heap snapshot
function Take-HeapSnapshot {
    param([string]$ServiceName, [string]$Suffix)
    
    $pidFile = "$OutputDir/$ServiceName.pid"
    if (Test-Path $pidFile) {
        $pid = Get-Content $pidFile -Raw
        $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
        $filename = "$OutputDir/heap-$ServiceName-$timestamp$Suffix.heapsnapshot"
        
        Write-Host "Taking heap snapshot for $ServiceName..." -ForegroundColor Yellow
        
        try {
            # Send signal to trigger heap snapshot
            if ($IsWindows -or $env:OS -eq "Windows_NT") {
                & taskkill /PID $pid /SIGNAL USR2 2>$null
            } else {
                & kill -USR2 $pid
            }
            
            Start-Sleep -Seconds 3
            
            # Look for generated heap snapshot
            $heapFiles = Get-ChildItem -Path "." -Filter "Heap*.heapsnapshot" | Sort-Object LastWriteTime -Descending
            if ($heapFiles.Count -gt 0) {
                $latestHeap = $heapFiles[0]
                Copy-Item $latestHeap.FullName $filename
                Remove-Item $latestHeap.FullName
                Write-Host "Heap snapshot saved: $filename" -ForegroundColor Green
            }
        }
        catch {
            Write-Warning "Could not take heap snapshot for $ServiceName: $_"
        }
    }
}

# Function to monitor memory usage
function Monitor-MemoryUsage {
    param([string]$ServiceName, [int]$Duration)
    
    $pidFile = "$OutputDir/$ServiceName.pid"
    if (!(Test-Path $pidFile)) {
        return
    }
    
    $pid = Get-Content $pidFile -Raw
    $logFile = "$OutputDir/memory-$ServiceName-$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    
    Write-Host "Monitoring $ServiceName memory usage..." -ForegroundColor Cyan
    
    $endTime = (Get-Date).AddSeconds($Duration)
    $maxMemory = 0
    $minMemory = [double]::MaxValue
    
    while ((Get-Date) -lt $endTime) {
        try {
            $process = Get-Process -Id $pid -ErrorAction SilentlyContinue
            if ($process) {
                $memoryMB = [math]::Round($process.WorkingSet64 / 1MB, 2)
                $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
                
                if ($memoryMB -gt $maxMemory) { $maxMemory = $memoryMB }
                if ($memoryMB -lt $minMemory) { $minMemory = $memoryMB }
                
                "$timestamp - Memory: $memoryMB MB" | Add-Content $logFile
                Write-Host "$timestamp - $ServiceName: $memoryMB MB" -ForegroundColor White
            }
        }
        catch {
            Write-Warning "Error monitoring $ServiceName: $_"
        }
        
        Start-Sleep -Seconds 5
    }
    
    Write-Host "$ServiceName Memory Range: $minMemory MB - $maxMemory MB" -ForegroundColor Yellow
}

# Function to stop service
function Stop-Service {
    param([string]$ServiceName)
    
    $pidFile = "$OutputDir/$ServiceName.pid"
    if (Test-Path $pidFile) {
        $pid = Get-Content $pidFile -Raw
        try {
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
            Remove-Item $pidFile -Force
            Write-Host "Stopped $ServiceName (PID: $pid)" -ForegroundColor Green
        }
        catch {
            Write-Warning "Could not stop $ServiceName: $_"
        }
    }
}

# Main execution
try {
    $processes = @()
    
    # Start services
    if ($Service -eq "both" -or $Service -eq "client") {
        $processes += @{ Name = "client"; Process = Start-ServiceWithProfiling "client" 9229 }
    }
    if ($Service -eq "both" -or $Service -eq "server") {
        $processes += @{ Name = "server"; Process = Start-ServiceWithProfiling "server" 9230 }
    }
    
    # Wait a moment for services to start
    Start-Sleep -Seconds 5
    
    # Take initial heap snapshots
    Write-Host "`n📸 Taking initial heap snapshots..." -ForegroundColor Yellow
    if ($Service -eq "both" -or $Service -eq "client") {
        Take-HeapSnapshot "client" "-start"
    }
    if ($Service -eq "both" -or $Service -eq "server") {
        Take-HeapSnapshot "server" "-start"
    }
    
    # Monitor memory usage
    Write-Host "`n📊 Monitoring memory usage for $Duration seconds..." -ForegroundColor Yellow
    
    $monitorJobs = @()
    if ($Service -eq "both" -or $Service -eq "client") {
        $monitorJobs += Start-Job -ScriptBlock { param($ServiceName, $Duration, $OutputDir) 
            & ".\scripts\memory-monitor.js" --output-dir $OutputDir --interval 5000
        } -ArgumentList "client", $Duration, $OutputDir
    }
    if ($Service -eq "both" -or $Service -eq "server") {
        $monitorJobs += Start-Job -ScriptBlock { param($ServiceName, $Duration, $OutputDir)
            & ".\scripts\memory-monitor.js" --output-dir $OutputDir --interval 5000
        } -ArgumentList "server", $Duration, $OutputDir
    }
    
    # Wait for monitoring duration
    Start-Sleep -Seconds $Duration
    
    # Stop monitoring jobs
    $monitorJobs | Stop-Job
    $monitorJobs | Remove-Job
    
    # Take final heap snapshots
    Write-Host "`n📸 Taking final heap snapshots..." -ForegroundColor Yellow
    if ($Service -eq "both" -or $Service -eq "client") {
        Take-HeapSnapshot "client" "-end"
    }
    if ($Service -eq "both" -or $Service -eq "server") {
        Take-HeapSnapshot "server" "-end"
    }
    
    # Stop services
    Write-Host "`n🛑 Stopping services..." -ForegroundColor Yellow
    if ($Service -eq "both" -or $Service -eq "client") {
        Stop-Service "client"
    }
    if ($Service -eq "both" -or $Service -eq "server") {
        Stop-Service "server"
    }
    
    # Analyze results
    Write-Host "`n📋 Analyzing results..." -ForegroundColor Green
    & ".\scripts\memory-analysis.js" --output-dir $OutputDir
    
    Write-Host "`n✅ Memory profiling completed!" -ForegroundColor Green
    Write-Host "📁 Results saved in: $OutputDir" -ForegroundColor Yellow
    Write-Host "🔍 Open Chrome DevTools (chrome://inspect) to analyze heap snapshots" -ForegroundColor Cyan
    
} catch {
    Write-Error "❌ Error during memory profiling: $_"
    
    # Cleanup on error
    if ($Service -eq "both" -or $Service -eq "client") {
        Stop-Service "client"
    }
    if ($Service -eq "both" -or $Service -eq "server") {
        Stop-Service "server"
    }
    
    exit 1
}

