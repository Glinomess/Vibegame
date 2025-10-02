# Memory Profiling Script for Erudit Battle
# Usage: .\scripts\memory-profiling.ps1 -Action [start|stop|analyze] -Service [client|server|both]

param(
    [Parameter(Mandatory=$true)]
    [ValidateSet("start", "stop", "analyze", "monitor", "heap-snapshot")]
    [string]$Action,
    
    [Parameter(Mandatory=$false)]
    [ValidateSet("client", "server", "both")]
    [string]$Service = "both",
    
    [Parameter(Mandatory=$false)]
    [int]$Duration = 60,
    
    [Parameter(Mandatory=$false)]
    [string]$OutputDir = "memory-dumps"
)

$ErrorActionPreference = "Stop"

# Create output directory
if (!(Test-Path $OutputDir)) {
    New-Item -ItemType Directory -Path $OutputDir -Force | Out-Null
}

function Start-MemoryProfiling {
    param([string]$ServiceName)
    
    Write-Host "Starting memory profiling for $ServiceName..." -ForegroundColor Green
    
    switch ($ServiceName) {
        "client" {
            # Start Vite with memory profiling
            $clientProcess = Start-Process -FilePath "node" -ArgumentList @(
                "--inspect=9229",
                "--max-old-space-size=1024",
                "--heapsnapshot-signal=SIGUSR2",
                "node_modules/.bin/vite"
            ) -PassThru -WindowStyle Hidden
            
            # Store PID for later use
            $clientProcess.Id | Out-File -FilePath "$OutputDir/client.pid" -Encoding ASCII
            Write-Host "Client PID: $($clientProcess.Id)" -ForegroundColor Yellow
        }
        
        "server" {
            # Start server with memory profiling
            $serverProcess = Start-Process -FilePath "node" -ArgumentList @(
                "--inspect=9230",
                "--max-old-space-size=512",
                "--heapsnapshot-signal=SIGUSR2",
                "server/dist/index.js"
            ) -PassThru -WindowStyle Hidden
            
            # Store PID for later use
            $serverProcess.Id | Out-File -FilePath "$OutputDir/server.pid" -Encoding ASCII
            Write-Host "Server PID: $($serverProcess.Id)" -ForegroundColor Yellow
        }
    }
}

function Stop-MemoryProfiling {
    param([string]$ServiceName)
    
    Write-Host "Stopping memory profiling for $ServiceName..." -ForegroundColor Yellow
    
    $pidFile = "$OutputDir/$ServiceName.pid"
    if (Test-Path $pidFile) {
        $pid = Get-Content $pidFile -Raw
        try {
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
            Remove-Item $pidFile -Force
            Write-Host "Stopped $ServiceName (PID: $pid)" -ForegroundColor Green
        }
        catch {
            Write-Warning "Could not stop process $pid: $_"
        }
    }
}

function Take-HeapSnapshot {
    param([string]$ServiceName, [string]$Suffix = "")
    
    $pidFile = "$OutputDir/$ServiceName.pid"
    if (Test-Path $pidFile) {
        $pid = Get-Content $pidFile -Raw
        $timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
        $filename = "$OutputDir/heap-$ServiceName-$timestamp$Suffix.heapsnapshot"
        
        try {
            # Send SIGUSR2 signal to trigger heap snapshot
            if ($IsWindows -or $env:OS -eq "Windows_NT") {
                # Windows: Use taskkill with signal
                & taskkill /PID $pid /SIGNAL USR2 2>$null
            } else {
                # Linux/macOS: Use kill command
                & kill -USR2 $pid
            }
            
            # Wait for snapshot to be created
            Start-Sleep -Seconds 5
            
            # Look for the generated heap snapshot file
            $heapFiles = Get-ChildItem -Path "." -Filter "Heap*.heapsnapshot" | Sort-Object LastWriteTime -Descending
            if ($heapFiles.Count -gt 0) {
                $latestHeap = $heapFiles[0]
                Copy-Item $latestHeap.FullName $filename
                Remove-Item $latestHeap.FullName
                Write-Host "Heap snapshot saved: $filename" -ForegroundColor Green
                return $filename
            }
        }
        catch {
            Write-Warning "Could not take heap snapshot for $ServiceName: $_"
        }
    }
    return $null
}

function Monitor-MemoryUsage {
    param([string]$ServiceName, [int]$Duration)
    
    $pidFile = "$OutputDir/$ServiceName.pid"
    if (!(Test-Path $pidFile)) {
        Write-Warning "No PID file found for $ServiceName"
        return
    }
    
    $pid = Get-Content $pidFile -Raw
    $logFile = "$OutputDir/memory-$ServiceName-$(Get-Date -Format 'yyyyMMdd-HHmmss').log"
    
    Write-Host "Monitoring memory usage for $ServiceName (PID: $pid) for $Duration seconds..." -ForegroundColor Green
    Write-Host "Log file: $logFile" -ForegroundColor Yellow
    
    $endTime = (Get-Date).AddSeconds($Duration)
    
    while ((Get-Date) -lt $endTime) {
        try {
            $process = Get-Process -Id $pid -ErrorAction SilentlyContinue
            if ($process) {
                $memoryMB = [math]::Round($process.WorkingSet64 / 1MB, 2)
                $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
                "$timestamp - Memory: $memoryMB MB" | Add-Content $logFile
                Write-Host "$timestamp - $ServiceName Memory: $memoryMB MB" -ForegroundColor Cyan
            } else {
                Write-Warning "Process $pid not found"
                break
            }
        }
        catch {
            Write-Warning "Error monitoring process $pid: $_"
        }
        
        Start-Sleep -Seconds 5
    }
}

function Analyze-MemoryDumps {
    Write-Host "Analyzing memory dumps..." -ForegroundColor Green
    
    $heapFiles = Get-ChildItem -Path $OutputDir -Filter "*.heapsnapshot" | Sort-Object LastWriteTime
    $logFiles = Get-ChildItem -Path $OutputDir -Filter "*.log" | Sort-Object LastWriteTime
    
    if ($heapFiles.Count -eq 0) {
        Write-Warning "No heap snapshot files found in $OutputDir"
        return
    }
    
    Write-Host "`n=== HEAP SNAPSHOTS ===" -ForegroundColor Yellow
    foreach ($file in $heapFiles) {
        $size = [math]::Round($file.Length / 1MB, 2)
        Write-Host "$($file.Name) - $size MB" -ForegroundColor White
    }
    
    Write-Host "`n=== MEMORY LOGS ===" -ForegroundColor Yellow
    foreach ($file in $logFiles) {
        Write-Host "`n$($file.Name):" -ForegroundColor White
        $content = Get-Content $file -Tail 10
        $content | ForEach-Object { Write-Host "  $_" -ForegroundColor Gray }
    }
    
    Write-Host "`n=== ANALYSIS INSTRUCTIONS ===" -ForegroundColor Yellow
    Write-Host "1. Open Chrome DevTools (chrome://inspect)" -ForegroundColor White
    Write-Host "2. Click 'Open dedicated DevTools for Node'" -ForegroundColor White
    Write-Host "3. Go to Memory tab" -ForegroundColor White
    Write-Host "4. Load heap snapshots for comparison" -ForegroundColor White
    Write-Host "5. Look for memory leaks in retained size" -ForegroundColor White
}

# Main execution
switch ($Action) {
    "start" {
        if ($Service -eq "both" -or $Service -eq "client") {
            Start-MemoryProfiling "client"
        }
        if ($Service -eq "both" -or $Service -eq "server") {
            Start-MemoryProfiling "server"
        }
        
        Write-Host "`nMemory profiling started!" -ForegroundColor Green
        Write-Host "Chrome DevTools URLs:" -ForegroundColor Yellow
        Write-Host "  Client: chrome://inspect/#devices" -ForegroundColor White
        Write-Host "  Server: chrome://inspect/#devices" -ForegroundColor White
    }
    
    "stop" {
        if ($Service -eq "both" -or $Service -eq "server") {
            Stop-MemoryProfiling "client"
        }
        if ($Service -eq "both" -or $Service -eq "server") {
            Stop-MemoryProfiling "server"
        }
    }
    
    "heap-snapshot" {
        if ($Service -eq "both" -or $Service -eq "client") {
            Take-HeapSnapshot "client" "-before"
        }
        if ($Service -eq "both" -or $Service -eq "server") {
            Take-HeapSnapshot "server" "-before"
        }
        
        Write-Host "`nWaiting 60 seconds before taking 'after' snapshot..." -ForegroundColor Yellow
        Start-Sleep -Seconds 60
        
        if ($Service -eq "both" -or $Service -eq "client") {
            Take-HeapSnapshot "client" "-after"
        }
        if ($Service -eq "both" -or $Service -eq "server") {
            Take-HeapSnapshot "server" "-after"
        }
    }
    
    "monitor" {
        if ($Service -eq "both" -or $Service -eq "client") {
            Monitor-MemoryUsage "client" $Duration
        }
        if ($Service -eq "both" -or $Service -eq "server") {
            Monitor-MemoryUsage "server" $Duration
        }
    }
    
    "analyze" {
        Analyze-MemoryDumps
    }
}

Write-Host "`nMemory profiling action '$Action' completed!" -ForegroundColor Green

