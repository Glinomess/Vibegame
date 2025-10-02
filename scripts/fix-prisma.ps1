# Prisma Migration Fix Script
# Автоматически исправляет распространенные проблемы с миграциями Prisma

param(
    [switch]$Force,
    [switch]$Verbose
)

Write-Host "🔧 Prisma Migration Fix Script" -ForegroundColor Cyan
Write-Host "=================================" -ForegroundColor Cyan

# Функция для логирования
function Write-Log {
    param($Message, $Level = "INFO")
    $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    $color = switch ($Level) {
        "ERROR" { "Red" }
        "WARNING" { "Yellow" }
        "SUCCESS" { "Green" }
        default { "White" }
    }
    Write-Host "[$timestamp] [$Level] $Message" -ForegroundColor $color
}

# Проверяем, что мы в правильной директории
if (-not (Test-Path "server/prisma/schema.prisma")) {
    Write-Log "❌ Файл schema.prisma не найден. Убедитесь, что вы находитесь в корневой директории проекта." "ERROR"
    exit 1
}

Write-Log "📁 Переходим в директорию server..."
Set-Location "server"

try {
    # Шаг 1: Останавливаем все процессы Node.js
    Write-Log "🛑 Останавливаем процессы Node.js..."
    $nodeProcesses = Get-Process -Name "node" -ErrorAction SilentlyContinue
    if ($nodeProcesses) {
        $nodeProcesses | Stop-Process -Force
        Write-Log "✅ Остановлено $($nodeProcesses.Count) процессов Node.js" "SUCCESS"
    } else {
        Write-Log "ℹ️ Процессы Node.js не найдены"
    }

    # Шаг 2: Очищаем кэш Prisma
    Write-Log "🧹 Очищаем кэш Prisma..."
    $prismaCache = "node_modules\.prisma"
    if (Test-Path $prismaCache) {
        Remove-Item -Recurse -Force $prismaCache -ErrorAction SilentlyContinue
        Write-Log "✅ Кэш Prisma очищен" "SUCCESS"
    } else {
        Write-Log "ℹ️ Кэш Prisma не найден"
    }

    # Шаг 3: Проверяем статус миграций
    Write-Log "📊 Проверяем статус миграций..."
    $migrateStatus = npx prisma migrate status 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Log "✅ Миграции в актуальном состоянии" "SUCCESS"
        if ($Verbose) {
            Write-Host $migrateStatus
        }
    } else {
        Write-Log "⚠️ Проблемы с миграциями обнаружены" "WARNING"
        Write-Host $migrateStatus
    }

    # Шаг 4: Генерируем клиент Prisma
    Write-Log "🔨 Генерируем клиент Prisma..."
    $generateOutput = npx prisma generate 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Log "✅ Клиент Prisma успешно сгенерирован" "SUCCESS"
        if ($Verbose) {
            Write-Host $generateOutput
        }
    } else {
        Write-Log "❌ Ошибка при генерации клиента Prisma" "ERROR"
        Write-Host $generateOutput
        exit 1
    }

    # Шаг 5: Проверяем подключение к базе данных
    Write-Log "🔌 Проверяем подключение к базе данных..."
    $dbPullOutput = npx prisma db pull 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Log "✅ Подключение к базе данных работает" "SUCCESS"
        if ($Verbose) {
            Write-Host $dbPullOutput
        }
    } else {
        Write-Log "❌ Ошибка подключения к базе данных" "ERROR"
        Write-Host $dbPullOutput
        exit 1
    }

    # Шаг 6: Финальная проверка
    Write-Log "🔍 Выполняем финальную проверку..."
    $finalStatus = npx prisma migrate status 2>&1
    if ($LASTEXITCODE -eq 0) {
        Write-Log "✅ Все проверки пройдены успешно!" "SUCCESS"
        Write-Host ""
        Write-Host "🎉 Prisma настроен и готов к работе!" -ForegroundColor Green
        Write-Host ""
        Write-Host "Доступные команды:" -ForegroundColor Yellow
        Write-Host "  npm run prisma:generate  - Генерация клиента" -ForegroundColor White
        Write-Host "  npm run prisma:migrate   - Разработка миграций" -ForegroundColor White
        Write-Host "  npm run prisma:deploy    - Применение миграций в продакшене" -ForegroundColor White
        Write-Host "  npm run prisma:seed      - Заполнение базы тестовыми данными" -ForegroundColor White
    } else {
        Write-Log "❌ Финальная проверка не пройдена" "ERROR"
        Write-Host $finalStatus
        exit 1
    }

} catch {
    Write-Log "❌ Критическая ошибка: $($_.Exception.Message)" "ERROR"
    exit 1
} finally {
    # Возвращаемся в корневую директорию
    Set-Location ".."
}

Write-Host ""
Write-Log "🏁 Скрипт завершен" "SUCCESS"


