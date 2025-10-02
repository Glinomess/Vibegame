# Скрипт для настройки медиа-инфраструктуры
param(
    [switch]$Dev,
    [switch]$Prod,
    [switch]$Clean
)

Write-Host "🎬 Настройка медиа-инфраструктуры Erudit Battle" -ForegroundColor Cyan

if ($Clean) {
    Write-Host "🧹 Очистка существующих контейнеров..." -ForegroundColor Yellow
    docker-compose -f docker-compose.media.yml down -v
    docker system prune -f
    Write-Host "✅ Очистка завершена" -ForegroundColor Green
}

if ($Dev) {
    Write-Host "🔧 Запуск в режиме разработки..." -ForegroundColor Yellow
    
    # Создаем папки
    New-Item -ItemType Directory -Force -Path "server/temp"
    New-Item -ItemType Directory -Force -Path "server/media"
    New-Item -ItemType Directory -Force -Path "server/uploads"
    
    # Копируем пример конфигурации
    if (!(Test-Path "server/.env")) {
        Copy-Item "server/env.example" "server/.env"
        Write-Host "📝 Создан файл .env из примера" -ForegroundColor Green
    }
    
    # Запускаем контейнеры
    docker-compose -f docker-compose.media.yml up -d
    
    Write-Host "✅ Медиа-инфраструктура запущена в режиме разработки" -ForegroundColor Green
    Write-Host "🌐 MinIO: http://localhost:9001 (admin/admin123)" -ForegroundColor Cyan
    Write-Host "🔗 API: http://localhost:3001" -ForegroundColor Cyan
    Write-Host "📺 Nginx: http://localhost" -ForegroundColor Cyan
}

if ($Prod) {
    Write-Host "🚀 Запуск в режиме продакшена..." -ForegroundColor Yellow
    
    # Проверяем наличие переменных окружения
    $requiredVars = @("AWS_ACCESS_KEY_ID", "AWS_SECRET_ACCESS_KEY", "S3_BUCKET_NAME")
    $missingVars = @()
    
    foreach ($var in $requiredVars) {
        if (![Environment]::GetEnvironmentVariable($var)) {
            $missingVars += $var
        }
    }
    
    if ($missingVars.Count -gt 0) {
        Write-Host "❌ Отсутствуют переменные окружения: $($missingVars -join ', ')" -ForegroundColor Red
        Write-Host "Пожалуйста, установите их перед запуском в продакшене" -ForegroundColor Yellow
        exit 1
    }
    
    # Запускаем контейнеры
    docker-compose -f docker-compose.media.yml up -d
    
    Write-Host "✅ Медиа-инфраструктура запущена в режиме продакшена" -ForegroundColor Green
}

Write-Host "🎉 Настройка завершена!" -ForegroundColor Green
