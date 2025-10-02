[CmdletBinding()]
param(
    [int]$TimeoutSeconds = 180
)

$ErrorActionPreference = 'Stop'

function Write-Step {
    param([string]$Message)
    Write-Host "`n== $Message ==" -ForegroundColor Cyan
}

function Invoke-CommandSafe {
    param(
        [string]$Command,
        [string[]]$Arguments,
        [string]$WorkingDirectory = $PWD
    )

    Write-Host ("{0} {1}" -f $Command, ($Arguments -join ' ')) -ForegroundColor Gray
    $process = Start-Process -FilePath $Command -ArgumentList $Arguments -WorkingDirectory $WorkingDirectory -NoNewWindow -Wait -PassThru
    if ($process.ExitCode -ne 0) {
        throw "Command '$Command' exited with code $($process.ExitCode)"
    }
}

function Test-PortOpen {
    param(
        [int]$Port,
        [string]$Address = '127.0.0.1'
    )
    try {
        $client = New-Object System.Net.Sockets.TcpClient
        $client.ReceiveTimeout = 2000
        $client.SendTimeout = 2000
        $client.Connect($Address, $Port)
        $client.Close()
        return $true
    }
    catch {
        return $false
    }
}

function Wait-Port {
    param(
        [int]$Port,
        [string]$Name,
        [int]$Timeout = $TimeoutSeconds
    )
    $deadline = (Get-Date).AddSeconds($Timeout)
    while ((Get-Date) -lt $deadline) {
        if (Test-PortOpen -Port $Port) {
            Write-Host ("{0} is available on port {1}" -f $Name, $Port) -ForegroundColor Green
            return
        }
        Start-Sleep -Seconds 2
    }
    throw ("{0} did not become ready on port {1} within {2} seconds" -f $Name, $Port, $Timeout)
}

function Ensure-PortAvailable {
    param(
        [int]$Port,
        [string]$Name
    )
    $active = Get-NetTCPConnection -LocalPort $Port -ErrorAction SilentlyContinue | Where-Object { $_.State -ne 'TimeWait' }
    if ($active) {
        throw ("{0}: port {1} is already bound by PID {2}" -f $Name, $Port, $active[0].OwningProcess)
    }
    Write-Host ("{0}: port {1} is free" -f $Name, $Port) -ForegroundColor Green
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$serverDir = Join-Path $repoRoot 'server'
$envExample = Join-Path $serverDir '.env.example'
$envFile = Join-Path $serverDir '.env'

Write-Step '.env file'
if (-not (Test-Path $envFile)) {
    if (-not (Test-Path $envExample)) {
        throw ".env.example not found at $envExample"
    }
    Copy-Item $envExample $envFile -Force
    Write-Host 'Created server/.env from .env.example'
}
else {
    Write-Host 'server/.env already exists, skipping copy'
}

Write-Step 'Docker services (Postgres, Redis)'
if (Get-Command docker-compose -ErrorAction SilentlyContinue) {
    Invoke-CommandSafe -Command 'docker-compose' -Arguments @('up','-d','postgres','redis') -WorkingDirectory $repoRoot
}
elseif (Get-Command docker -ErrorAction SilentlyContinue) {
    Invoke-CommandSafe -Command 'docker' -Arguments @('compose','up','-d','postgres','redis') -WorkingDirectory $repoRoot
}
else {
    throw 'Docker Compose not found. Install Docker Desktop or docker-compose.'
}

Write-Step 'Waiting for services'
Wait-Port -Port 5432 -Name 'PostgreSQL'
Wait-Port -Port 6379 -Name 'Redis'

Write-Step 'Prisma migrate'
Invoke-CommandSafe -Command 'pnpm' -Arguments @('--dir','server','exec','prisma','migrate','deploy') -WorkingDirectory $repoRoot

Write-Step 'Prisma seed'
Invoke-CommandSafe -Command 'pnpm' -Arguments @('--dir','server','exec','tsx','prisma/seed.ts') -WorkingDirectory $repoRoot

Write-Step 'Backend port check'
if (Test-PortOpen -Port 8787) {
    Write-Host 'Backend already responding on port 8787' -ForegroundColor Green
}
else {
    Ensure-PortAvailable -Port 8787 -Name 'Backend'
    Write-Host 'Backend is not running yet - start dev server with `pnpm dev`.' -ForegroundColor Yellow
}

Write-Host "`nPreflight finished successfully." -ForegroundColor Cyan
