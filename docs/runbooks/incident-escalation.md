# Runbook: Эскалация инцидентов

## Обзор

Этот runbook описывает процедуры эскалации инцидентов и план действий при возникновении проблем в системе Erudit Battle.

## Уровни инцидентов

### P0 - Критический (Critical)
- **Время реакции**: 15 минут
- **Время восстановления**: 1 час
- **Примеры**:
  - Полная недоступность системы
  - Потеря данных
  - Безопасность скомпрометирована
  - Невозможность проведения игр

### P1 - Высокий (High)
- **Время реакции**: 1 час
- **Время восстановления**: 4 часа
- **Примеры**:
  - Частичная недоступность функций
  - Проблемы с производительностью
  - Ошибки в критических функциях
  - Проблемы с синхронизацией

### P2 - Средний (Medium)
- **Время реакции**: 4 часа
- **Время восстановления**: 1 день
- **Примеры**:
  - Проблемы с импортом паков
  - Ошибки в админ-панели
  - Проблемы с медиа обработкой
  - Незначительные баги

### P3 - Низкий (Low)
- **Время реакции**: 1 день
- **Время восстановления**: 1 неделя
- **Примеры**:
  - Улучшения UX
  - Документация
  - Рефакторинг
  - Оптимизация

## План эскалации

### 1. Первичная реакция

#### P0 - Критический
1. **Немедленно** уведомить команду
2. **В течение 5 минут** начать диагностику
3. **В течение 15 минут** определить причину
4. **В течение 1 часа** восстановить работу

#### P1 - Высокий
1. **В течение 15 минут** уведомить команду
2. **В течение 1 часа** начать диагностику
3. **В течение 4 часов** восстановить работу

#### P2 - Средний
1. **В течение 1 часа** уведомить команду
2. **В течение 4 часов** начать диагностику
3. **В течение 1 дня** восстановить работу

### 2. Эскалация по времени

#### 15 минут без прогресса (P0)
- Эскалировать к Lead Developer
- Уведомить Product Manager
- Подготовить план rollback

#### 1 час без прогресса (P1)
- Эскалировать к Tech Lead
- Уведомить CTO
- Рассмотреть привлечение внешних ресурсов

#### 4 часа без прогресса (P2)
- Эскалировать к Engineering Manager
- Уведомить stakeholders
- Планировать workaround

### 3. Эскалация по ролям

#### Developer → Lead Developer
- Технические проблемы
- Необходимость архитектурных решений
- Проблемы с инфраструктурой

#### Lead Developer → Tech Lead
- Критические системные проблемы
- Проблемы безопасности
- Необходимость внешней помощи

#### Tech Lead → CTO
- Стратегические решения
- Проблемы с поставщиками
- Необходимость дополнительных ресурсов

## Каналы связи

### Экстренные каналы

#### Slack
- **#incidents** - основной канал для инцидентов
- **#alerts** - автоматические алерты
- **#on-call** - дежурная смена

#### Телефон
- **Горячая линия**: +7-XXX-XXX-XXXX
- **Дежурный инженер**: +7-XXX-XXX-XXXX
- **Менеджер**: +7-XXX-XXX-XXXX

#### Email
- **incidents@erudit-battle.com** - уведомления об инцидентах
- **alerts@erudit-battle.com** - автоматические алерты
- **oncall@erudit-battle.com** - дежурная смена

### Неэкстренные каналы

#### Jira
- **Проект**: ERUDIT
- **Тип**: Incident
- **Приоритет**: P0, P1, P2, P3

#### Confluence
- **Страница**: Incident Reports
- **Шаблон**: Incident Report Template

## Процедуры уведомления

### 1. Автоматические уведомления

#### Мониторинг системы
```yaml
# monitoring/notifications.yml
notifications:
  - name: "Critical Alert"
    condition: "error_rate > 10%"
    channels: ["slack", "email", "sms"]
    recipients: ["oncall", "lead-dev", "manager"]
    
  - name: "High Error Rate"
    condition: "error_rate > 5%"
    channels: ["slack", "email"]
    recipients: ["oncall", "lead-dev"]
    
  - name: "Deployment Failed"
    condition: "deployment_status == 'failed'"
    channels: ["slack", "email"]
    recipients: ["oncall", "devops"]
```

#### Скрипты уведомления

```powershell
# scripts/notify.ps1
param(
    [string]$Type = "incident",
    [string]$Severity = "medium",
    [string]$Message = "",
    [string]$WebhookUrl = ""
)

# Отправка в Slack
if ($WebhookUrl) {
    $body = @{
        text = "🚨 $Type Alert: $Message"
        severity = $Severity
        timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
    } | ConvertTo-Json
    
    Invoke-RestMethod -Uri $WebhookUrl -Method Post -Body $body -ContentType "application/json"
}
```

### 2. Ручные уведомления

#### Шаблон уведомления

```
🚨 INCIDENT ALERT
Severity: P0/P1/P2/P3
Time: YYYY-MM-DD HH:MM:SS
Service: Erudit Battle
Issue: Brief description
Impact: What's affected
Status: Investigating/Identified/Monitoring/Resolved
Assignee: @username
ETA: Estimated time to resolution
```

#### Процедура уведомления

1. **Определить уровень инцидента**
2. **Выбрать каналы уведомления**
3. **Отправить уведомление**
4. **Обновлять статус каждые 15 минут**
5. **Уведомить о разрешении**

## Роли и ответственность

### On-Call Engineer
- **Первичная реакция** на инциденты
- **Диагностика** и определение причины
- **Восстановление** работы системы
- **Эскалация** при необходимости

### Lead Developer
- **Техническое руководство** при сложных инцидентах
- **Архитектурные решения** для быстрого восстановления
- **Координация** команды разработки

### Tech Lead
- **Стратегические решения** при критических инцидентах
- **Координация** с внешними поставщиками
- **Управление ресурсами** для восстановления

### Product Manager
- **Коммуникация** с пользователями
- **Приоритизация** исправлений
- **Координация** с бизнес-командой

## Документирование инцидентов

### 1. Incident Report Template

```markdown
# Incident Report - [DATE]

## Summary
Brief description of the incident

## Timeline
- HH:MM - Initial detection
- HH:MM - Investigation started
- HH:MM - Root cause identified
- HH:MM - Resolution implemented
- HH:MM - Service restored

## Impact
- Services affected
- Users impacted
- Duration of outage

## Root Cause
Detailed analysis of the root cause

## Resolution
Steps taken to resolve the incident

## Prevention
Actions to prevent similar incidents

## Lessons Learned
Key takeaways and improvements
```

### 2. Post-Incident Review

#### В течение 24 часов
- [ ] Incident report создан
- [ ] Root cause analysis выполнен
- [ ] Immediate fixes внедрены
- [ ] Stakeholders уведомлены

#### В течение 1 недели
- [ ] Post-incident review проведен
- [ ] Action items определены
- [ ] Timeline для исправлений установлен
- [ ] Процессы обновлены

#### В течение 1 месяца
- [ ] Все action items выполнены
- [ ] Мониторинг улучшен
- [ ] Процедуры обновлены
- [ ] Команда обучена

## Контакты

### Команда разработки
- **Lead Developer**: lead-dev@erudit-battle.com
- **Tech Lead**: tech-lead@erudit-battle.com
- **DevOps Engineer**: devops@erudit-battle.com

### Менеджмент
- **Product Manager**: pm@erudit-battle.com
- **Engineering Manager**: em@erudit-battle.com
- **CTO**: cto@erudit-battle.com

### Экстренные контакты
- **Горячая линия**: +7-XXX-XXX-XXXX
- **Дежурный инженер**: +7-XXX-XXX-XXXX
- **Менеджер**: +7-XXX-XXX-XXXX

### Внешние поставщики
- **AWS Support**: support@aws.com
- **Docker Support**: support@docker.com
- **GitHub Support**: support@github.com
