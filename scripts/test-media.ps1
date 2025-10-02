# Скрипт для тестирования медиа-функциональности
param(
    [string]$BaseUrl = "http://localhost:3001",
    [string]$TestFile = "test-video.mp4"
)

Write-Host "🎬 Тестирование медиа-функциональности" -ForegroundColor Cyan

# Проверяем доступность сервера
Write-Host "🔍 Проверка доступности сервера..." -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$BaseUrl/api/media/metadata?url=test" -Method GET -ErrorAction Stop
    Write-Host "✅ Сервер доступен" -ForegroundColor Green
} catch {
    Write-Host "❌ Сервер недоступен: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Создаем тестовый файл если его нет
if (!(Test-Path $TestFile)) {
    Write-Host "📝 Создание тестового файла..." -ForegroundColor Yellow
    # Создаем простой тестовый файл (1MB)
    $bytes = New-Object byte[] 1048576
    (New-Object Random).NextBytes($bytes)
    [System.IO.File]::WriteAllBytes($TestFile, $bytes)
    Write-Host "✅ Тестовый файл создан: $TestFile" -ForegroundColor Green
}

# Тест загрузки файла
Write-Host "📤 Тест загрузки файла..." -ForegroundColor Yellow
try {
    $fileBytes = [System.IO.File]::ReadAllBytes($TestFile)
    $boundary = [System.Guid]::NewGuid().ToString()
    $LF = "`r`n"
    
    $bodyLines = (
        "--$boundary",
        "Content-Disposition: form-data; name=`"file`"; filename=`"$TestFile`"",
        "Content-Type: application/octet-stream",
        "",
        [System.Text.Encoding]::GetEncoding("iso-8859-1").GetString($fileBytes),
        "--$boundary--",
        ""
    ) -join $LF
    
    $response = Invoke-RestMethod -Uri "$BaseUrl/api/media/upload" -Method POST -Body $bodyLines -ContentType "multipart/form-data; boundary=$boundary"
    
    if ($response.success) {
        Write-Host "✅ Файл успешно загружен: $($response.url)" -ForegroundColor Green
        $uploadedUrl = $response.url
    } else {
        Write-Host "❌ Ошибка загрузки файла" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ Ошибка загрузки файла: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}

# Тест получения метаданных
Write-Host "📊 Тест получения метаданных..." -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$BaseUrl/api/media/metadata?url=$uploadedUrl" -Method GET
    Write-Host "✅ Метаданные получены" -ForegroundColor Green
    Write-Host "   Размер: $($response.metadata.format.size) байт" -ForegroundColor Cyan
} catch {
    Write-Host "❌ Ошибка получения метаданных: $($_.Exception.Message)" -ForegroundColor Red
}

# Тест создания превью
Write-Host "🖼️ Тест создания превью..." -ForegroundColor Yellow
try {
    $body = @{
        inputUrl = $uploadedUrl
        timeOffset = 5
    } | ConvertTo-Json
    
    $response = Invoke-RestMethod -Uri "$BaseUrl/api/media/thumbnail" -Method POST -Body $body -ContentType "application/json"
    
    if ($response.success) {
        Write-Host "✅ Превью создано: $($response.thumbnailUrl)" -ForegroundColor Green
    } else {
        Write-Host "❌ Ошибка создания превью" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Ошибка создания превью: $($_.Exception.Message)" -ForegroundColor Red
}

# Тест обработки видео
Write-Host "🎥 Тест обработки видео..." -ForegroundColor Yellow
try {
    $body = @{
        inputUrl = $uploadedUrl
        quality = "medium"
        format = "mp4"
        duration = 30
    } | ConvertTo-Json
    
    $response = Invoke-RestMethod -Uri "$BaseUrl/api/media/process" -Method POST -Body $body -ContentType "application/json"
    
    if ($response.success) {
        Write-Host "✅ Видео обработано: $($response.result.url)" -ForegroundColor Green
    } else {
        Write-Host "❌ Ошибка обработки видео" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Ошибка обработки видео: $($_.Exception.Message)" -ForegroundColor Red
}

# Тест создания HLS
Write-Host "📺 Тест создания HLS..." -ForegroundColor Yellow
try {
    $body = @{
        inputUrl = $uploadedUrl
        createHLS = $true
        quality = "medium"
    } | ConvertTo-Json
    
    $response = Invoke-RestMethod -Uri "$BaseUrl/api/media/process" -Method POST -Body $body -ContentType "application/json"
    
    if ($response.success) {
        Write-Host "✅ HLS создан: $($response.result.playlistUrl)" -ForegroundColor Green
        Write-Host "   Сегментов: $($response.result.segments.Count)" -ForegroundColor Cyan
    } else {
        Write-Host "❌ Ошибка создания HLS" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Ошибка создания HLS: $($_.Exception.Message)" -ForegroundColor Red
}

# Тест извлечения аудио
Write-Host "🎵 Тест извлечения аудио..." -ForegroundColor Yellow
try {
    $body = @{
        inputUrl = $uploadedUrl
    } | ConvertTo-Json
    
    $response = Invoke-RestMethod -Uri "$BaseUrl/api/media/extract-audio" -Method POST -Body $body -ContentType "application/json"
    
    if ($response.success) {
        Write-Host "✅ Аудио извлечено: $($response.audioUrl)" -ForegroundColor Green
    } else {
        Write-Host "❌ Ошибка извлечения аудио" -ForegroundColor Red
    }
} catch {
    Write-Host "❌ Ошибка извлечения аудио: $($_.Exception.Message)" -ForegroundColor Red
}

# Очистка тестового файла
Write-Host "🧹 Очистка тестового файла..." -ForegroundColor Yellow
if (Test-Path $TestFile) {
    Remove-Item $TestFile
    Write-Host "✅ Тестовый файл удален" -ForegroundColor Green
}

Write-Host "🎉 Тестирование завершено!" -ForegroundColor Green
