# Bind Mount Cache Script for Windows
# Creates bind mounts for CI build dependency caching

param(
    [switch]$Setup,
    [switch]$Clean,
    [switch]$Status,
    [string]$CacheDir = "C:\docker-cache",
    [string]$LogFile = "bind-mount-cache.log"
)

# Colors for output
$Red = "`e[31m"
$Green = "`e[32m"
$Yellow = "`e[33m"
$Blue = "`e[34m"
$Cyan = "`e[36m"
$Reset = "`e[0m"

function Write-ColorOutput {
    param([string]$Message, [string]$Color = $Reset)
    Write-Host "$Color$Message$Reset"
}

function Write-Log {
    param([string]$Message, [string]$Level = "INFO")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $logEntry = "[$timestamp] [$level] $Message"
    Add-Content -Path $LogFile -Value $logEntry
    Write-ColorOutput $logEntry $(switch ($Level) { "ERROR" { $Red } "WARN" { $Yellow } "INFO" { $Green } default { $Reset } })
}

function New-CacheDirectory {
    param([string]$Path)
    
    try {
        if (-not (Test-Path $Path)) {
            New-Item -ItemType Directory -Path $Path -Force | Out-Null
            Write-Log "Created cache directory: $Path" "INFO"
        }
        
        # Create subdirectories for different cache types
        $subdirs = @("node_modules", "npm-cache", "pnpm-cache", "yarn-cache", "pip-cache", "apt-cache")
        foreach ($subdir in $subdirs) {
            $subdirPath = Join-Path $Path $subdir
            if (-not (Test-Path $subdirPath)) {
                New-Item -ItemType Directory -Path $subdirPath -Force | Out-Null
                Write-Log "Created cache subdirectory: $subdirPath" "INFO"
            }
        }
        
        return $true
    } catch {
        Write-Log "Failed to create cache directory: $($_.Exception.Message)" "ERROR"
        return $false
    }
}

function Get-CacheStatus {
    param([string]$CacheDir)
    
    $status = @{
        Exists = Test-Path $CacheDir
        Size = 0
        Subdirectories = @()
        LastModified = $null
    }
    
    if ($status.Exists) {
        try {
            $dirInfo = Get-Item $CacheDir
            $status.Size = (Get-ChildItem $CacheDir -Recurse -Force | Measure-Object -Property Length -Sum).Sum
            $status.LastModified = $dirInfo.LastWriteTime
            $status.Subdirectories = Get-ChildItem $CacheDir -Directory | ForEach-Object { $_.Name }
        } catch {
            Write-Log "Failed to get cache status: $($_.Exception.Message)" "ERROR"
        }
    }
    
    return $status
}

function New-DockerComposeWithCache {
    param([string]$CacheDir)
    
    $composeContent = @"
version: '3.9'
services:
  app:
    build: .
    volumes:
      # Bind mount caches to prevent overlay2 bloat
      - ${CacheDir}/node_modules:/app/node_modules
      - ${CacheDir}/npm-cache:/root/.npm
      - ${CacheDir}/pnpm-cache:/root/.pnpm
      - ${CacheDir}/yarn-cache:/root/.yarn
      - ${CacheDir}/pip-cache:/root/.cache/pip
      - ${CacheDir}/apt-cache:/var/cache/apt
    environment:
      - NODE_ENV=production
      - NPM_CONFIG_CACHE=/root/.npm
      - PNPM_CACHE_DIR=/root/.pnpm
      - YARN_CACHE_FOLDER=/root/.yarn
    # Overlay2 optimization
    tmpfs:
      - /tmp:size=1g,noexec,nosuid,nodev
      - /var/tmp:size=512m,noexec,nosuid,nodev
"@
    
    $composeFile = "docker-compose.cache.yml"
    $composeContent | Out-File -FilePath $composeFile -Encoding UTF8
    Write-Log "Created Docker Compose file with cache bind mounts: $composeFile" "INFO"
    return $composeFile
}

function New-DockerfileWithCache {
    $dockerfileContent = @"
# Multi-stage build with cache optimization
FROM node:18-alpine AS base

# Install pnpm
RUN npm install -g pnpm@9.0.0

# Set working directory
WORKDIR /app

# Copy package files
COPY package.json pnpm-lock.yaml ./
COPY server/package.json server/pnpm-lock.yaml ./server/

# Install dependencies with cache mount
RUN --mount=type=cache,target=/root/.pnpm \
    pnpm install --frozen-lockfile

# Copy source code
COPY . .

# Build the application
RUN pnpm build

# Production stage
FROM node:18-alpine AS production

# Install pnpm and curl
RUN npm install -g pnpm@9.0.0 && apk add --no-cache curl

# Set working directory
WORKDIR /app

# Copy built application
COPY --from=base /app/dist ./dist
COPY --from=base /app/server/dist ./server/dist
COPY --from=base /app/server/prisma ./server/prisma
COPY --from=base /app/server/node_modules ./server/node_modules
COPY --from=base /app/server/package.json ./server/package.json

# Set environment
ENV NODE_ENV=production
ENV PORT=3000

# Expose port
EXPOSE 3000

# Start the application
CMD ["node", "server/dist/index.js"]
"@
    
    $dockerfileFile = "Dockerfile.cache"
    $dockerfileContent | Out-File -FilePath $dockerfileFile -Encoding UTF8
    Write-Log "Created optimized Dockerfile with cache mounts: $dockerfileFile" "INFO"
    return $dockerfileFile
}

function Start-CacheSetup {
    Write-ColorOutput "=== Bind Mount Cache Setup ===" $Blue
    Write-Log "Starting bind mount cache setup" "INFO"
    
    # Create cache directory
    if (-not (New-CacheDirectory -Path $CacheDir)) {
        Write-ColorOutput "Failed to create cache directory" $Red
        return $false
    }
    
    # Create Docker Compose file with cache
    $composeFile = New-DockerComposeWithCache -CacheDir $CacheDir
    
    # Create optimized Dockerfile
    $dockerfileFile = New-DockerfileWithCache
    
    Write-ColorOutput "`n=== Cache Setup Complete ===" $Green
    Write-ColorOutput "Cache directory: $CacheDir" $Cyan
    Write-ColorOutput "Docker Compose: $composeFile" $Cyan
    Write-ColorOutput "Dockerfile: $dockerfileFile" $Cyan
    
    Write-ColorOutput "`n=== Usage ===" $Yellow
    Write-ColorOutput "To use the cache:" $Reset
    Write-ColorOutput "  docker-compose -f $composeFile up --build" $Reset
    Write-ColorOutput "  docker build -f $dockerfileFile -t myapp ." $Reset
    
    Write-Log "Bind mount cache setup completed" "INFO"
    return $true
}

function Start-CacheClean {
    Write-ColorOutput "=== Cleaning Bind Mount Cache ===" $Blue
    Write-Log "Starting cache cleanup" "INFO"
    
    try {
        if (Test-Path $CacheDir) {
            Remove-Item $CacheDir -Recurse -Force
            Write-Log "Removed cache directory: $CacheDir" "INFO"
        }
        
        # Remove generated files
        $files = @("docker-compose.cache.yml", "Dockerfile.cache")
        foreach ($file in $files) {
            if (Test-Path $file) {
                Remove-Item $file -Force
                Write-Log "Removed file: $file" "INFO"
            }
        }
        
        Write-Log "Cache cleanup completed" "INFO"
    } catch {
        Write-Log "Failed to clean cache: $($_.Exception.Message)" "ERROR"
    }
}

function Show-CacheStatus {
    Write-ColorOutput "=== Bind Mount Cache Status ===" $Blue
    Write-ColorOutput "Generated at: $(Get-Date)" $Green
    
    $status = Get-CacheStatus -CacheDir $CacheDir
    
    Write-ColorOutput "`n=== Cache Directory Status ===" $Cyan
    Write-ColorOutput "Path: $CacheDir" $Reset
    Write-ColorOutput "Exists: $(if ($status.Exists) { 'Yes' } else { 'No' })" $(if ($status.Exists) { $Green } else { $Red })
    
    if ($status.Exists) {
        $sizeMB = [math]::Round($status.Size / 1MB, 2)
        Write-ColorOutput "Size: $sizeMB MB" $Reset
        Write-ColorOutput "Last Modified: $($status.LastModified)" $Reset
        Write-ColorOutput "Subdirectories: $($status.Subdirectories -join ', ')" $Reset
    }
    
    # Check for generated files
    Write-ColorOutput "`n=== Generated Files ===" $Cyan
    $files = @("docker-compose.cache.yml", "Dockerfile.cache")
    foreach ($file in $files) {
        $exists = Test-Path $file
        Write-ColorOutput "$file : $(if ($exists) { 'Exists' } else { 'Not found' })" $(if ($exists) { $Green } else { $Yellow })
    }
}

# Main execution
if ($Setup) {
    Start-CacheSetup
} elseif ($Clean) {
    Start-CacheClean
} elseif ($Status) {
    Show-CacheStatus
} else {
    Write-ColorOutput "Bind Mount Cache Manager" $Blue
    Write-ColorOutput "Usage:" $Yellow
    Write-ColorOutput "  .\bind-mount-cache.ps1 -Setup              # Set up bind mount cache" $Reset
    Write-ColorOutput "  .\bind-mount-cache.ps1 -Clean              # Clean cache and generated files" $Reset
    Write-ColorOutput "  .\bind-mount-cache.ps1 -Status             # Show cache status" $Reset
    Write-ColorOutput "  .\bind-mount-cache.ps1 -CacheDir C:\cache  # Specify cache directory" $Reset
    Write-ColorOutput ""
    Write-ColorOutput "Examples:" $Yellow
    Write-ColorOutput "  .\bind-mount-cache.ps1 -Setup              # Set up cache" $Reset
    Write-ColorOutput "  .\bind-mount-cache.ps1 -Status             # Check status" $Reset
    Write-ColorOutput "  .\bind-mount-cache.ps1 -Clean              # Clean everything" $Reset
}
