# Docker Run with Resource Limits
# Примеры запуска контейнеров с ограничениями ресурсов

param(
    [string]$Image = "nginx:alpine",
    [string]$Name = "test-container",
    [switch]$Interactive = $false,
    [switch]$Remove = $true
)

Write-Host "=== Docker Run with Resource Limits ===" -ForegroundColor Green
Write-Host ""

# Базовые лимиты для веб-приложения
$webAppLimits = @"
docker run -d --name $Name `
  --memory=512m --memory-swap=1g `
  --memory-reservation=384m `
  --cpus="1.5" `
  --pids-limit=256 `
  --oom-kill-disable=false `
  --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 `
  -p 8080:80 `
  $Image
"@

# Лимиты для базы данных
$databaseLimits = @"
docker run -d --name $Name `
  --memory=1g --memory-swap=2g `
  --memory-reservation=768m `
  --cpus="2.0" `
  --pids-limit=512 `
  --oom-kill-disable=false `
  --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 `
  -e POSTGRES_PASSWORD=password `
  -p 5432:5432 `
  postgres:16-alpine
"@

# Лимиты для Redis
$redisLimits = @"
docker run -d --name $Name `
  --memory=256m --memory-swap=512m `
  --memory-reservation=192m `
  --cpus="0.5" `
  --pids-limit=128 `
  --oom-kill-disable=false `
  --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 `
  -p 6379:6379 `
  redis:7-alpine
"@

# Лимиты для разработки
$devLimits = @"
docker run -it --name $Name `
  --memory=1g --memory-swap=2g `
  --memory-reservation=512m `
  --cpus="2.0" `
  --pids-limit=1024 `
  --oom-kill-disable=false `
  --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 `
  -v ${PWD}:/app `
  node:18-alpine sh
"@

Write-Host "1. Web Application Limits:" -ForegroundColor Yellow
Write-Host $webAppLimits
Write-Host ""

Write-Host "2. Database Limits:" -ForegroundColor Yellow
Write-Host $databaseLimits
Write-Host ""

Write-Host "3. Redis Limits:" -ForegroundColor Yellow
Write-Host $redisLimits
Write-Host ""

Write-Host "4. Development Container Limits:" -ForegroundColor Yellow
Write-Host $devLimits
Write-Host ""

# Функция для запуска контейнера с лимитами
function Start-ContainerWithLimits {
    param(
        [string]$Image,
        [string]$Name,
        [string]$Type = "web"
    )
    
    $limits = switch ($Type) {
        "web" { $webAppLimits }
        "database" { $databaseLimits }
        "redis" { $redisLimits }
        "dev" { $devLimits }
        default { $webAppLimits }
    }
    
    Write-Host "Starting container with $Type limits..." -ForegroundColor Cyan
    
    # Заменяем переменные в команде
    $command = $limits -replace '\$Name', $Name -replace '\$Image', $Image
    
    # Выполняем команду
    Write-Host "Executing: $command" -ForegroundColor Gray
    & docker run -d --name $Name `
      --memory=512m --memory-swap=1g `
      --memory-reservation=384m `
      --cpus="1.5" `
      --pids-limit=256 `
      --oom-kill-disable=false `
      --log-driver=json-file --log-opt max-size=10m --log-opt max-file=3 `
      -p 8080:80 `
      $Image
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host "Container '$Name' started successfully!" -ForegroundColor Green
        
        # Показываем информацию о контейнере
        Write-Host "`nContainer Info:" -ForegroundColor Yellow
        docker inspect $Name --format "Name: {{.Name}}
Image: {{.Config.Image}}
Memory: {{.HostConfig.Memory}}
MemorySwap: {{.HostConfig.MemorySwap}}
MemoryReservation: {{.HostConfig.MemoryReservation}}
CpuQuota: {{.HostConfig.CpuQuota}}
CpuPeriod: {{.HostConfig.CpuPeriod}}
PidsLimit: {{.HostConfig.PidsLimit}}
OomKillDisable: {{.HostConfig.OomKillDisable}}"
    } else {
        Write-Host "Failed to start container!" -ForegroundColor Red
    }
}

# Если передан параметр для запуска
if ($Image -and $Name) {
    Start-ContainerWithLimits -Image $Image -Name $Name -Type "web"
}

Write-Host "`n=== Usage Examples ===" -ForegroundColor Green
Write-Host "Start web app: .\docker-run-with-limits.ps1 -Image nginx:alpine -Name my-web-app"
Write-Host "Start database: .\docker-run-with-limits.ps1 -Image postgres:16-alpine -Name my-db"
Write-Host "Start Redis: .\docker-run-with-limits.ps1 -Image redis:7-alpine -Name my-redis"
Write-Host "Start dev container: .\docker-run-with-limits.ps1 -Image node:18-alpine -Name my-dev -Interactive"
