# Runbook: Мониторинг и алерты

## Обзор

Этот runbook описывает настройку мониторинга, алертов и процедуры их обработки для системы Erudit Battle.

## Системы мониторинга

### 1. Application Monitoring

#### Health Checks
- **Endpoint**: `/api/health`
- **Частота**: каждые 30 секунд
- **Таймаут**: 5 секунд
- **Порог**: 95% успешности

#### Performance Metrics
- **Response Time**: < 2 секунд
- **Throughput**: > 100 RPS
- **Error Rate**: < 1%
- **CPU Usage**: < 80%
- **Memory Usage**: < 85%

### 2. Infrastructure Monitoring

#### Database (PostgreSQL)
- **Connection Pool**: < 80% utilization
- **Query Time**: < 1 секунда
- **Lock Wait Time**: < 100ms
- **Disk Usage**: < 85%

#### Redis
- **Memory Usage**: < 80%
- **Hit Rate**: > 95%
- **Connection Count**: < 1000
- **Command Latency**: < 1ms

#### Docker Containers
- **CPU Usage**: < 80%
- **Memory Usage**: < 85%
- **Disk Usage**: < 90%
- **Restart Count**: < 5 в час

### 3. Business Metrics

#### Game Metrics
- **Active Games**: > 0
- **Games per Hour**: > 10
- **Average Game Duration**: 30-60 минут
- **Player Satisfaction**: > 4.0/5.0

#### Media Metrics
- **Media Upload Success**: > 95%
- **HLS Processing Time**: < 30 секунд
- **Media Playback Success**: > 98%

## Настройка алертов

### 1. Critical Alerts (P0)

#### System Down
```yaml
alert: "System Down"
condition: "health_check_status == 'down'"
severity: "critical"
channels: ["slack", "email", "sms"]
recipients: ["oncall", "lead-dev", "manager"]
```

#### Database Unavailable
```yaml
alert: "Database Unavailable"
condition: "database_status == 'down'"
severity: "critical"
channels: ["slack", "email", "sms"]
recipients: ["oncall", "devops", "lead-dev"]
```

#### High Error Rate
```yaml
alert: "High Error Rate"
condition: "error_rate > 10%"
severity: "critical"
channels: ["slack", "email", "sms"]
recipients: ["oncall", "lead-dev", "manager"]
```

### 2. Warning Alerts (P1)

#### High Response Time
```yaml
alert: "High Response Time"
condition: "response_time > 5s"
severity: "warning"
channels: ["slack", "email"]
recipients: ["oncall", "lead-dev"]
```

#### High CPU Usage
```yaml
alert: "High CPU Usage"
condition: "cpu_usage > 80%"
severity: "warning"
channels: ["slack", "email"]
recipients: ["oncall", "devops"]
```

#### Low Disk Space
```yaml
alert: "Low Disk Space"
condition: "disk_usage > 85%"
severity: "warning"
channels: ["slack", "email"]
recipients: ["oncall", "devops"]
```

### 3. Info Alerts (P2)

#### Deployment Completed
```yaml
alert: "Deployment Completed"
condition: "deployment_status == 'success'"
severity: "info"
channels: ["slack"]
recipients: ["dev-team"]
```

#### High Memory Usage
```yaml
alert: "High Memory Usage"
condition: "memory_usage > 80%"
severity: "info"
channels: ["slack"]
recipients: ["oncall", "devops"]
```

## Инструменты мониторинга

### 1. Prometheus + Grafana

#### Установка
```bash
# Запуск Prometheus
docker-compose -f docker-compose.monitoring.yml up -d prometheus

# Запуск Grafana
docker-compose -f docker-compose.monitoring.yml up -d grafana
```

#### Конфигурация
```yaml
# prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'erudit-battle'
    static_configs:
      - targets: ['app:3000']
    metrics_path: '/api/metrics'
    scrape_interval: 30s
```

### 2. Custom Metrics

#### Application Metrics
```typescript
// server/src/metrics.ts
import { register, Counter, Histogram, Gauge } from 'prom-client';

export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route']
});

export const activeConnections = new Gauge({
  name: 'websocket_connections_active',
  help: 'Number of active WebSocket connections'
});
```

#### Business Metrics
```typescript
export const gamesActive = new Gauge({
  name: 'games_active_total',
  help: 'Number of active games'
});

export const questionsImported = new Counter({
  name: 'questions_imported_total',
  help: 'Total number of questions imported',
  labelNames: ['pack_id', 'status']
});

export const mediaProcessed = new Counter({
  name: 'media_processed_total',
  help: 'Total number of media files processed',
  labelNames: ['type', 'status']
});
```

### 3. Log Aggregation

#### ELK Stack
```yaml
# docker-compose.monitoring.yml
version: '3.8'
services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.11.0
    environment:
      - discovery.type=single-node
      - xpack.security.enabled=false
    ports:
      - "9200:9200"

  logstash:
    image: docker.elastic.co/logstash/logstash:8.11.0
    volumes:
      - ./logstash.conf:/usr/share/logstash/pipeline/logstash.conf
    ports:
      - "5044:5044"

  kibana:
    image: docker.elastic.co/kibana/kibana:8.11.0
    environment:
      - ELASTICSEARCH_HOSTS=http://elasticsearch:9200
    ports:
      - "5601:5601"
```

## Дашборды

### 1. System Overview Dashboard

#### Метрики
- CPU Usage (per container)
- Memory Usage (per container)
- Disk Usage (per volume)
- Network I/O (per container)
- Container Restart Count

#### Графики
- Response Time over Time
- Error Rate over Time
- Active Connections over Time
- Resource Usage over Time

### 2. Application Dashboard

#### Метрики
- HTTP Request Rate
- HTTP Error Rate
- Database Connection Pool
- Redis Hit Rate
- WebSocket Connections

#### Графики
- Request Duration Distribution
- Error Rate by Endpoint
- Database Query Performance
- Cache Hit Rate

### 3. Business Dashboard

#### Метрики
- Active Games
- Questions Imported
- Media Files Processed
- Player Satisfaction
- Revenue Metrics

#### Графики
- Games per Hour
- Import Success Rate
- Media Processing Time
- User Engagement

## Процедуры обработки алертов

### 1. Получение алерта

#### Первичная реакция
1. **Определить уровень критичности**
2. **Проверить статус системы**
3. **Начать диагностику**
4. **Уведомить команду**

#### Диагностика
```bash
# Проверить статус системы
curl -f http://localhost:3000/api/health

# Проверить логи
docker-compose logs app | tail -100

# Проверить ресурсы
docker stats

# Проверить базу данных
docker-compose exec postgres psql -U erudit -d erudit -c "SELECT 1;"
```

### 2. Классификация алертов

#### False Positive
- Алерт сработал по ошибке
- Система работает нормально
- Обновить конфигурацию мониторинга

#### True Positive
- Проблема действительно существует
- Начать процедуры восстановления
- Документировать инцидент

#### Maintenance
- Плановые работы
- Ожидаемое поведение
- Временно отключить алерты

### 3. Восстановление

#### Автоматическое восстановление
- Перезапуск сервисов
- Очистка кэша
- Переключение на резервные системы

#### Ручное восстановление
- Диагностика проблемы
- Применение исправлений
- Проверка работоспособности

## Настройка уведомлений

### 1. Slack Integration

#### Webhook Configuration
```bash
# Создать Slack App
# Получить Webhook URL
# Настроить каналы уведомлений
```

#### Message Templates
```json
{
  "text": "🚨 Critical Alert",
  "attachments": [
    {
      "color": "danger",
      "fields": [
        {
          "title": "Service",
          "value": "Erudit Battle",
          "short": true
        },
        {
          "title": "Severity",
          "value": "Critical",
          "short": true
        },
        {
          "title": "Message",
          "value": "System is down",
          "short": false
        }
      ]
    }
  ]
}
```

### 2. Email Notifications

#### SMTP Configuration
```yaml
# config/notifications.yml
smtp:
  host: smtp.gmail.com
  port: 587
  username: alerts@erudit-battle.com
  password: ${SMTP_PASSWORD}
  tls: true
```

#### Email Templates
```html
<!DOCTYPE html>
<html>
<head>
    <title>Alert Notification</title>
</head>
<body>
    <h2>🚨 {{ severity }} Alert</h2>
    <p><strong>Service:</strong> {{ service }}</p>
    <p><strong>Message:</strong> {{ message }}</p>
    <p><strong>Time:</strong> {{ timestamp }}</p>
    <p><strong>Status:</strong> {{ status }}</p>
</body>
</html>
```

### 3. SMS Notifications

#### Twilio Integration
```typescript
// server/src/notifications/sms.ts
import twilio from 'twilio';

const client = twilio(process.env.TWILIO_SID, process.env.TWILIO_TOKEN);

export async function sendSMS(to: string, message: string) {
  try {
    await client.messages.create({
      body: message,
      from: process.env.TWILIO_PHONE,
      to: to
    });
  } catch (error) {
    console.error('SMS sending failed:', error);
  }
}
```

## Обслуживание мониторинга

### 1. Регулярные проверки

#### Ежедневно
- [ ] Проверить статус всех сервисов
- [ ] Просмотреть алерты за последние 24 часа
- [ ] Проверить производительность системы

#### Еженедельно
- [ ] Анализ трендов производительности
- [ ] Обновление дашбордов
- [ ] Проверка конфигурации алертов

#### Ежемесячно
- [ ] Анализ эффективности мониторинга
- [ ] Оптимизация метрик
- [ ] Обновление документации

### 2. Настройка и оптимизация

#### Добавление новых метрик
1. Определить бизнес-ценность метрики
2. Реализовать сбор метрики
3. Настроить визуализацию
4. Создать алерты при необходимости

#### Оптимизация алертов
1. Анализ частоты срабатывания
2. Настройка пороговых значений
3. Группировка связанных алертов
4. Настройка подавления дубликатов

## Контакты

- **DevOps**: devops@erudit-battle.com
- **Monitoring Team**: monitoring@erudit-battle.com
- **Экстренная связь**: +7-XXX-XXX-XXXX
