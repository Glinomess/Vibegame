[CmdletBinding()]
param(
    [string]$Version = "15.3.0",
    [string]$Browser = "chromium",
    [switch]$Component,
    [string]$Spec,
    [string]$ProjectPath
)

$ErrorActionPreference = "Stop"

$restoreElectron = $env:ELECTRON_RUN_AS_NODE
$electronCleared = $false
if ($restoreElectron) {
    Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
    $electronCleared = $true
}

try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw "Docker CLI is not available in PATH."
    }

    if ($ProjectPath) {
        $resolvedPath = Resolve-Path $ProjectPath
    }
    else {
        $resolvedPath = Get-Location
    }

    $unixPath = ($resolvedPath.ProviderPath) -replace '\\','/'
    $image    = "cypress/included:$Version"

    $commandArgs = @(
        "run",
        "--rm",
        "-v",
        "${unixPath}:/e2e",
        "-w",
        "/e2e",
        $image,
        "npx",
        "cypress",
        "run",
        "--browser",
        $Browser,
        "--headless"
    )

    if ($Component) {
        $commandArgs += "--component"
    }
    else {
        $commandArgs += "--e2e"
    }

    if ($Spec) {
        $commandArgs += @("--spec", $Spec)
    }

    Write-Host "Running: docker $($commandArgs -join ' ')" -ForegroundColor Cyan

    try {
        & docker @commandArgs
    }
    finally {
        $code = $LASTEXITCODE
        if ($null -eq $code) { $code = 0 }
        Write-Host "Exit code: $code"
    }
}
finally {
    if ($electronCleared) {
        if ($null -ne $restoreElectron -and $restoreElectron -ne '') {
            $env:ELECTRON_RUN_AS_NODE = $restoreElectron
        }
        else {
            Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue | Out-Null
        }
    }
}
