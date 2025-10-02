[CmdletBinding()]
param(
    [string]$Version = "15.3.0",
    [switch]$SkipNpx
)

$ErrorActionPreference = "Stop"

function Write-Section {
    param([string]$Title)
    Write-Host ""
    Write-Host "== $Title ==" -ForegroundColor Cyan
}

$cacheRoot = Join-Path (Join-Path $env:LOCALAPPDATA "Cypress") "Cache"
$base      = Join-Path $cacheRoot $Version
$exe       = Join-Path $base "Cypress\Cypress.exe"

$electronInfo = @{
    Process = [Environment]::GetEnvironmentVariable('ELECTRON_RUN_AS_NODE', 'Process')
    User    = [Environment]::GetEnvironmentVariable('ELECTRON_RUN_AS_NODE', 'User')
    Machine = [Environment]::GetEnvironmentVariable('ELECTRON_RUN_AS_NODE', 'Machine')
}

Write-Section "ENVIRONMENT"
foreach ($scope in 'Process', 'User', 'Machine') {
    $value = $electronInfo[$scope]
    if ([string]::IsNullOrEmpty($value)) {
        Write-Host ("ELECTRON_RUN_AS_NODE [{0}]: (not set)" -f $scope) -ForegroundColor Gray
    }
    else {
        Write-Host ("ELECTRON_RUN_AS_NODE [{0}]: '{1}'" -f $scope, $value) -ForegroundColor Gray
    }
}
if ($electronInfo.Process) {
    Write-Warning "ELECTRON_RUN_AS_NODE is present in this session; Electron apps fall back to plain Node.js. Clearing it temporarily."
}
if ($electronInfo.User -or $electronInfo.Machine) {
    Write-Warning "ELECTRON_RUN_AS_NODE is defined at the USER or MACHINE scope. Remove it via System Properties ? Environment Variables so Cypress CLI can run."
}

$restoreElectron = $electronInfo.Process
$envCleared = $false
if ($electronInfo.Process) {
    Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
    $envCleared = $true
}

try {
    Write-Section "PATHS"
    Write-Host "Expected binary:" -ForegroundColor Gray
    Write-Host "  $exe"
    Write-Host ""
    Write-Host "where cypress:" -ForegroundColor Gray
    $resolved = & cmd /c "where cypress 2>nul"
    if ($resolved) {
        $resolved -split "`r?`n" | Where-Object { $_ } | ForEach-Object { Write-Host "  $_" }
    }
    else {
        Write-Host "  (not found in PATH)"
    }

    try {
        $command = Get-Command cypress -ErrorAction Stop
        Write-Host ""
        Write-Host "Get-Command cypress:" -ForegroundColor Gray
        $command | Format-List Source,Definition,CommandType
    }
    catch {
        Write-Host ""
        Write-Host "Get-Command cypress:" -ForegroundColor Gray
        Write-Host "  (not resolved)"
    }

    Write-Section "FILE & STREAMS"
    if (-not (Test-Path $exe)) {
        Write-Warning "Cypress.exe not found at expected location."
    }
    else {
        Get-Item $exe | Format-List FullName,Length,CreationTime,LastWriteTime
        try {
            $streams = Get-Item $exe -Stream *
            if ($streams) {
                $streams | Format-Table Stream,Length
            }
            else {
                Write-Host "No alternate data streams detected."
            }
        }
        catch {
            Write-Warning "Could not enumerate alternate data streams: $_"
        }
    }

    Write-Section "SIGNATURE"
    if (Test-Path $exe) {
        try {
            (Get-AuthenticodeSignature $exe) | Format-List Status,StatusMessage,SignerCertificate
        }
        catch {
            Write-Warning "Failed to read Authenticode signature: $_"
        }
    }

    Write-Section "HASH"
    if (Test-Path $exe) {
        try {
            Get-FileHash $exe -Algorithm SHA256
        }
        catch {
            Write-Warning "Failed to compute SHA256 hash: $_"
        }
    }

    Write-Section "DIRECT RUN"
    if (Test-Path $exe) {
        $directCommands = @(
            @{ Label = "--version";    Args = @('--version') },
            @{ Label = "--smoke-test"; Args = @('--smoke-test') }
        )

        foreach ($entry in $directCommands) {
            $label = $entry.Label
            $args  = $entry.Args
            Write-Host ("Running: {0} {1}" -f $exe, ($args -join ' ')) -ForegroundColor Gray
            $global:LASTEXITCODE = 0
            try {
                & $exe @args
            }
            catch {
                Write-Warning "Execution failed: $_"
            }
            $code = $LASTEXITCODE
            if ($null -eq $code) { $code = 0 }
            Write-Host ("Exit: {0}" -f $code)
            Write-Host ""
        }
    }

    if (-not $SkipNpx) {
        Write-Section "CYPRESS VIA NPX (FORCED)"
        if (-not (Test-Path $exe)) {
            Write-Warning "Skipping npx run because the binary is missing."
        }
        else {
            $previousBinary = $env:CYPRESS_RUN_BINARY
            try {
                $env:CYPRESS_RUN_BINARY = $exe
                $global:LASTEXITCODE = 0
                npx cypress verify --verbose
            }
            catch {
                Write-Warning "npx cypress verify failed: $_"
            }
            finally {
                if ($null -ne $previousBinary) {
                    $env:CYPRESS_RUN_BINARY = $previousBinary
                }
                else {
                    Remove-Item Env:CYPRESS_RUN_BINARY -ErrorAction SilentlyContinue | Out-Null
                }
            }
        }
    }
}
finally {
    if ($envCleared) {
        if ($null -ne $restoreElectron -and $restoreElectron -ne '') {
            $env:ELECTRON_RUN_AS_NODE = $restoreElectron
        }
        else {
            Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue | Out-Null
        }
    }
}
