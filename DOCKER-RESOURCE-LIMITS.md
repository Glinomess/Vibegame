# Docker Resource Limits Configuration

## Обзор

Этот документ описывает настройку ограничений ресурсов для Docker в среде Windows с WSL2.

## Настроенные ограничения

### 1. Ограничения логов контейнеров

**Файл конфигурации:** `/etc/docker/daemon.json` (в WSL2)

```json
{
  "log-driver": "json-file",
  "log-opts": {
    "max-size": "10m",
    "max-file": "3"
  }
}
```

**Что это означает:**
- `max-size: "10m"` - максимальный размер одного лог-файла 10 МБ
- `max-file: "3"` - максимальное количество лог-файлов 3
- Общий максимальный размер логов на контейнер: 30 МБ

### 2. Ограничения ulimits

```json
"default-ulimits": {
  "memlock": {
    "Hard": -1,
    "Name": "memlock",
    "Soft": -1
  },
  "nofile": {
    "Hard": 65536,
    "Name": "nofile",
    "Soft": 65536
  }
}
```

**Что это означает:**
- `memlock: -1` - неограниченная память для блокировки
- `nofile: 65536` - максимум 65536 открытых файлов

### 3. Дополнительные настройки

```json
{
  "storage-driver": "overlay2",
  "storage-opts": [
    "overlay2.override_kernel_check=true"
  ],
  "live-restore": true,
  "userland-proxy": false,
  "experimental": false
}
```

## Применение настроек

### Для Windows + WSL2:

1. **Создание конфигурации:**
   ```powershell
   wsl -d docker-desktop -- sh -c 'cat > /etc/docker/daemon.json << "EOF"
   {
     "log-driver": "json-file",
     "log-opts": {
       "max-size": "10m",
       "max-file": "3"
     }
   }
   EOF'
   ```

2. **Перезапуск Docker Desktop:**
   ```powershell
   Get-Process "Docker Desktop" | Stop-Process -Force
   Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
   ```

### Для Linux (systemd):

1. **Создание systemd override:**
   ```bash
   sudo systemctl edit docker
   ```

2. **Добавление ограничений:**
   ```ini
   [Service]
   MemoryHigh=80%
   MemoryMax=90%
   CPUQuota=200%
   ```

3. **Применение:**
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl restart docker
   ```

## Мониторинг ресурсов

Используйте скрипт `docker-resource-monitor.ps1` для мониторинга:

```powershell
.\docker-resource-monitor.ps1
```

## Проверка настроек

### Проверка драйвера логов:
```bash
docker info --format "{{.LoggingDriver}}"
```

### Проверка конфигурации:
```bash
docker info --format "{{.LoggingDriver}}"
```

### Проверка размера логов:
```bash
docker logs <container_name> --details
```

## Рекомендации

1. **Регулярно очищайте неиспользуемые ресурсы:**
   ```bash
   docker system prune -a
   ```

2. **Мониторьте использование диска:**
   ```bash
   docker system df
   ```

3. **Используйте ограничения на уровне контейнера:**
   ```bash
   docker run --memory=512m --cpus=1.0 <image>
   ```

4. **Настройте ротацию логов в приложениях:**
   - Используйте logrotate
   - Настройте уровни логирования
   - Ограничьте количество логов в коде

## Troubleshooting

### Проблема: Логи занимают много места
**Решение:** Проверьте настройки `max-size` и `max-file` в daemon.json

### Проблема: Контейнеры не запускаются
**Решение:** Проверьте ulimits и доступные ресурсы

### Проблема: Медленная работа Docker
**Решение:** Ограничьте CPU квоту в systemd или используйте cgroups

## Дополнительные ресурсы

- [Docker daemon configuration](https://docs.docker.com/engine/reference/commandline/dockerd/)
- [Logging drivers](https://docs.docker.com/config/containers/logging/)
- [Systemd resource limits](https://www.freedesktop.org/software/systemd/man/systemd.resource-control.html)
