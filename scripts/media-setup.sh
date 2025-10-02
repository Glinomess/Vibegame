#!/bin/bash

# Скрипт для настройки медиа-инфраструктуры
set -e

echo "🎬 Настройка медиа-инфраструктуры Erudit Battle"

# Функция для очистки
cleanup() {
    echo "🧹 Очистка существующих контейнеров..."
    docker-compose -f docker-compose.media.yml down -v
    docker system prune -f
    echo "✅ Очистка завершена"
}

# Функция для режима разработки
dev_mode() {
    echo "🔧 Запуск в режиме разработки..."
    
    # Создаем папки
    mkdir -p server/temp server/media server/uploads
    
    # Копируем пример конфигурации
    if [ ! -f "server/.env" ]; then
        cp server/env.example server/.env
        echo "📝 Создан файл .env из примера"
    fi
    
    # Запускаем контейнеры
    docker-compose -f docker-compose.media.yml up -d
    
    echo "✅ Медиа-инфраструктура запущена в режиме разработки"
    echo "🌐 MinIO: http://localhost:9001 (admin/admin123)"
    echo "🔗 API: http://localhost:3001"
    echo "📺 Nginx: http://localhost"
}

# Функция для режима продакшена
prod_mode() {
    echo "🚀 Запуск в режиме продакшена..."
    
    # Проверяем наличие переменных окружения
    required_vars=("AWS_ACCESS_KEY_ID" "AWS_SECRET_ACCESS_KEY" "S3_BUCKET_NAME")
    missing_vars=()
    
    for var in "${required_vars[@]}"; do
        if [ -z "${!var}" ]; then
            missing_vars+=("$var")
        fi
    done
    
    if [ ${#missing_vars[@]} -gt 0 ]; then
        echo "❌ Отсутствуют переменные окружения: ${missing_vars[*]}"
        echo "Пожалуйста, установите их перед запуском в продакшене"
        exit 1
    fi
    
    # Запускаем контейнеры
    docker-compose -f docker-compose.media.yml up -d
    
    echo "✅ Медиа-инфраструктура запущена в режиме продакшена"
}

# Обработка аргументов
case "${1:-}" in
    "clean")
        cleanup
        ;;
    "dev")
        dev_mode
        ;;
    "prod")
        prod_mode
        ;;
    *)
        echo "Использование: $0 {clean|dev|prod}"
        echo "  clean - Очистка контейнеров и данных"
        echo "  dev   - Запуск в режиме разработки"
        echo "  prod  - Запуск в режиме продакшена"
        exit 1
        ;;
esac

echo "🎉 Настройка завершена!"
