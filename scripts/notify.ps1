# Notification Script
param(
    [string]$Type = "deployment",
    [string]$Environment = "staging",
    [string]$Status = "success",
    [string]$Message = "",
    [string]$WebhookUrl = ""
)

Write-Host "📢 Sending notification..." -ForegroundColor Yellow

# Check if we're in the right directory
if (-not (Test-Path "package.json")) {
    Write-Error "❌ Please run this script from the project root directory"
    exit 1
}

# Determine environment details
$envDetails = @{
    "staging" = @{
        "url" = "http://localhost:3001"
        "color" = "warning"
        "emoji" = "🧪"
    }
    "production" = @{
        "url" = "http://localhost:3000"
        "color" = "danger"
        "emoji" = "🚀"
    }
}

$envInfo = $envDetails[$Environment]
if (-not $envInfo) {
    Write-Error "❌ Invalid environment: $Environment"
    exit 1
}

# Determine status details
$statusDetails = @{
    "success" = @{
        "color" = "good"
        "emoji" = "✅"
        "text" = "Success"
    }
    "failure" = @{
        "color" = "danger"
        "emoji" = "❌"
        "text" = "Failed"
    }
    "warning" = @{
        "color" = "warning"
        "emoji" = "⚠️"
        "text" = "Warning"
    }
    "info" = @{
        "color" = "#36a64f"
        "emoji" = "ℹ️"
        "text" = "Info"
    }
}

$statusInfo = $statusDetails[$Status]
if (-not $statusInfo) {
    Write-Error "❌ Invalid status: $Status"
    exit 1
}

# Determine type details
$typeDetails = @{
    "deployment" = @{
        "title" = "Deployment"
        "emoji" = "🚀"
    }
    "rollback" = @{
        "title" = "Rollback"
        "emoji" = "🔄"
    }
    "health" = @{
        "title" = "Health Check"
        "emoji" = "🏥"
    }
    "smoke" = @{
        "title" = "Smoke Test"
        "emoji" = "🧪"
    }
    "e2e" = @{
        "title" = "E2E Test"
        "emoji" = "🧪"
    }
}

$typeInfo = $typeDetails[$Type]
if (-not $typeInfo) {
    Write-Error "❌ Invalid type: $Type"
    exit 1
}

# Get current time
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"

# Get git information
$gitCommit = ""
$gitBranch = ""
try {
    $gitCommit = git rev-parse --short HEAD
    $gitBranch = git branch --show-current
} catch {
    Write-Warning "⚠️  Could not get git information"
}

# Create notification message
$title = "$($typeInfo.emoji) $($typeInfo.title) - $($envInfo.emoji) $Environment"
$statusText = "$($statusInfo.emoji) $($statusInfo.text)"

$fields = @(
    @{
        "title" = "Environment"
        "value" = "$($envInfo.emoji) $Environment"
        "short" = $true
    },
    @{
        "title" = "Status"
        "value" = $statusText
        "short" = $true
    },
    @{
        "title" = "URL"
        "value" = $envInfo.url
        "short" = $true
    },
    @{
        "title" = "Timestamp"
        "value" = $timestamp
        "short" = $true
    }
)

if ($gitCommit) {
    $fields += @{
        "title" = "Git Commit"
        "value" = $gitCommit
        "short" = $true
    }
}

if ($gitBranch) {
    $fields += @{
        "title" = "Git Branch"
        "value" = $gitBranch
        "short" = $true
    }
}

# Create Slack payload
$slackPayload = @{
    "attachments" = @(
        @{
            "color" = $statusInfo.color
            "title" = $title
            "text" = if ($Message) { $Message } else { "$($typeInfo.title) $($statusInfo.text.ToLower()) for $Environment environment" }
            "fields" = $fields
            "footer" = "Erudit Battle CI/CD"
            "ts" = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
        }
    )
} | ConvertTo-Json -Depth 10

# Send notification
if ($WebhookUrl) {
    try {
        Write-Host "📤 Sending notification to webhook..." -ForegroundColor Yellow
        Invoke-RestMethod -Uri $WebhookUrl -Method POST -Body $slackPayload -ContentType "application/json"
        Write-Host "✅ Notification sent successfully" -ForegroundColor Green
    } catch {
        Write-Error "❌ Failed to send notification: $($_.Exception.Message)"
        exit 1
    }
} else {
    Write-Host "📋 Notification payload:" -ForegroundColor Cyan
    Write-Host $slackPayload -ForegroundColor White
    Write-Host "`n💡 To send notifications, provide a webhook URL with -WebhookUrl parameter" -ForegroundColor Yellow
}

Write-Host "📢 Notification completed" -ForegroundColor Green
