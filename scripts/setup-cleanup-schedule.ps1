# Setup Automated Docker Cleanup Scheduling for Windows
# Creates scheduled tasks for regular Docker cleanup

param(
    [switch]$Remove,
    [switch]$List,
    [switch]$Force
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

function Test-Administrator {
    $currentUser = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($currentUser)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function New-CleanupTask {
    param(
        [string]$TaskName,
        [string]$ScriptPath,
        [string]$Arguments,
        [string]$Schedule,
        [string]$Description
    )
    
    try {
        # Create action
        $action = New-ScheduledTaskAction -Execute "PowerShell.exe" -Argument "-ExecutionPolicy Bypass -File `"$ScriptPath`" $Arguments"
        
        # Create trigger
        $trigger = switch ($Schedule) {
            "Daily" { New-ScheduledTaskTrigger -Daily -At "02:00" }
            "Weekly" { New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At "03:00" }
            "Hourly" { New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Hours 1) -RepetitionDuration (New-TimeSpan -Days 365) }
            default { New-ScheduledTaskTrigger -Daily -At "02:00" }
        }
        
        # Create settings
        $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -RunOnlyIfNetworkAvailable
        
        # Create principal (run as SYSTEM)
        $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
        
        # Register task
        Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Description $Description -Force
        
        Write-ColorOutput "✓ Created task: $TaskName" $Green
        return $true
    } catch {
        Write-ColorOutput "✗ Failed to create task $TaskName : $($_.Exception.Message)" $Red
        return $false
    }
}

function Remove-CleanupTask {
    param([string]$TaskName)
    
    try {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-ColorOutput "✓ Removed task: $TaskName" $Green
        return $true
    } catch {
        Write-ColorOutput "✗ Failed to remove task $TaskName : $($_.Exception.Message)" $Red
        return $false
    }
}

function Get-CleanupTasks {
    $tasks = @(
        "Docker-Cleanup-Daily",
        "Docker-Cleanup-Weekly", 
        "Docker-Log-Cleanup-Daily",
        "Docker-System-Cleanup-Weekly"
    )
    
    Write-ColorOutput "=== Docker Cleanup Scheduled Tasks ===" $Blue
    
    foreach ($taskName in $tasks) {
        try {
            $task = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
            if ($task) {
                $state = $task.State
                $lastRun = $task.LastRunTime
                $nextRun = $task.NextRunTime
                
                $statusColor = switch ($state) {
                    "Ready" { $Green }
                    "Running" { $Yellow }
                    "Disabled" { $Red }
                    default { $Reset }
                }
                
                Write-ColorOutput "Task: $taskName" $Cyan
                Write-ColorOutput "  State: $state" $statusColor
                Write-ColorOutput "  Last Run: $lastRun" $Reset
                Write-ColorOutput "  Next Run: $nextRun" $Reset
                Write-ColorOutput ""
            } else {
                Write-ColorOutput "Task: $taskName - Not Found" $Red
            }
        } catch {
            Write-ColorOutput "Task: $taskName - Error: $($_.Exception.Message)" $Red
        }
    }
}

function Install-CleanupTasks {
    Write-ColorOutput "=== Installing Docker Cleanup Scheduled Tasks ===" $Blue
    
    # Get script directory
    $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
    $dockerCleanupScript = Join-Path $scriptDir "docker-cleanup.ps1"
    $logCleanupScript = Join-Path $scriptDir "log-cleanup.ps1"
    
    # Check if scripts exist
    if (-not (Test-Path $dockerCleanupScript)) {
        Write-ColorOutput "✗ Docker cleanup script not found: $dockerCleanupScript" $Red
        return $false
    }
    
    if (-not (Test-Path $logCleanupScript)) {
        Write-ColorOutput "✗ Log cleanup script not found: $logCleanupScript" $Red
        return $false
    }
    
    $success = $true
    
    # Daily Docker cleanup (logs only)
    Write-ColorOutput "Creating daily Docker log cleanup task..." $Yellow
    $success = (New-CleanupTask -TaskName "Docker-Cleanup-Daily" -ScriptPath $dockerCleanupScript -Arguments "-LogsOnly" -Schedule "Daily" -Description "Daily Docker log cleanup") -and $success
    
    # Weekly full Docker cleanup
    Write-ColorOutput "Creating weekly full Docker cleanup task..." $Yellow
    $success = (New-CleanupTask -TaskName "Docker-Cleanup-Weekly" -ScriptPath $dockerCleanupScript -Arguments "-All" -Schedule "Weekly" -Description "Weekly full Docker system cleanup") -and $success
    
    # Daily log cleanup (detailed)
    Write-ColorOutput "Creating daily detailed log cleanup task..." $Yellow
    $success = (New-CleanupTask -TaskName "Docker-Log-Cleanup-Daily" -ScriptPath $logCleanupScript -Arguments "-AllContainers" -Schedule "Daily" -Description "Daily detailed Docker log cleanup") -and $success
    
    # Weekly system cleanup
    Write-ColorOutput "Creating weekly system cleanup task..." $Yellow
    $success = (New-CleanupTask -TaskName "Docker-System-Cleanup-Weekly" -ScriptPath $dockerCleanupScript -Arguments "-All" -Schedule "Weekly" -Description "Weekly Docker system and volume cleanup") -and $success
    
    if ($success) {
        Write-ColorOutput "`n✓ All cleanup tasks installed successfully!" $Green
        Write-ColorOutput "Tasks will run automatically according to their schedules." $Green
    } else {
        Write-ColorOutput "`n✗ Some tasks failed to install. Check the errors above." $Red
    }
    
    return $success
}

function Uninstall-CleanupTasks {
    Write-ColorOutput "=== Removing Docker Cleanup Scheduled Tasks ===" $Blue
    
    $tasks = @(
        "Docker-Cleanup-Daily",
        "Docker-Cleanup-Weekly",
        "Docker-Log-Cleanup-Daily", 
        "Docker-System-Cleanup-Weekly"
    )
    
    $success = $true
    
    foreach ($taskName in $tasks) {
        Write-ColorOutput "Removing task: $taskName" $Yellow
        $success = (Remove-CleanupTask -TaskName $taskName) -and $success
    }
    
    if ($success) {
        Write-ColorOutput "`n✓ All cleanup tasks removed successfully!" $Green
    } else {
        Write-ColorOutput "`n✗ Some tasks failed to remove. Check the errors above." $Red
    }
    
    return $success
}

# Main execution
if (-not (Test-Administrator)) {
    Write-ColorOutput "This script requires administrator privileges to manage scheduled tasks." $Red
    Write-ColorOutput "Please run PowerShell as Administrator and try again." $Red
    exit 1
}

if ($Remove) {
    Uninstall-CleanupTasks
} elseif ($List) {
    Get-CleanupTasks
} else {
    Write-ColorOutput "Docker Cleanup Scheduler Setup" $Blue
    Write-ColorOutput "This will create scheduled tasks for automatic Docker cleanup." $Yellow
    Write-ColorOutput ""
    
    if (-not $Force) {
        $response = Read-Host "Do you want to continue? (y/N)"
        if ($response -ne "y" -and $response -ne "Y") {
            Write-ColorOutput "Setup cancelled." $Yellow
            exit 0
        }
    }
    
    Install-CleanupTasks
    
    Write-ColorOutput "`n=== Usage ===" $Blue
    Write-ColorOutput "To view tasks: .\setup-cleanup-schedule.ps1 -List" $Reset
    Write-ColorOutput "To remove tasks: .\setup-cleanup-schedule.ps1 -Remove" $Reset
    Write-ColorOutput "To run cleanup manually: .\docker-cleanup.ps1 -All" $Reset
}
