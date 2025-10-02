# CTOP Container Monitor Setup Script
# Sets up and runs ctop for real-time Docker container monitoring

param(
    [switch]$Install,
    [switch]$Run,
    [switch]$Remove
)

function Write-ColorOutput($ForegroundColor) {
    $fc = $host.UI.RawUI.ForegroundColor
    $host.UI.RawUI.ForegroundColor = $ForegroundColor
    if ($args) {
        Write-Output $args
    } else {
        $input | Write-Output
    }
    $host.UI.RawUI.ForegroundColor = $fc
}

function Show-Header($Title) {
    Write-ColorOutput Yellow "`n" + "="*60
    Write-ColorOutput Yellow " $Title"
    Write-ColorOutput Yellow "="*60
}

function Install-CTop {
    Show-Header "INSTALLING CTOP CONTAINER MONITOR"
    Write-ColorOutput Green "Setting up ctop for real-time container monitoring..."
    
    try {
        # Check if Docker is running
        $dockerStatus = docker version 2>$null
        if ($LASTEXITCODE -ne 0) {
            Write-ColorOutput Red "Docker is not running or not accessible. Please start Docker first."
            return
        }
        
        # Pull the ctop image
        Write-ColorOutput Cyan "Pulling ctop image..."
        docker pull quay.io/vektorlab/ctop:latest
        
        if ($LASTEXITCODE -eq 0) {
            Write-ColorOutput Green "ctop image pulled successfully!"
        } else {
            Write-ColorOutput Red "Failed to pull ctop image."
            return
        }
        
        # Create a simple run script
        $runScript = @"
# Quick ctop launcher
docker run --rm -ti --name ctop --net host `
    -v /var/run/docker.sock:/var/run/docker.sock `
    quay.io/vektorlab/ctop:latest
"@
        
        $runScript | Out-File -FilePath "scripts/run-ctop.ps1" -Encoding UTF8
        Write-ColorOutput Green "Created run-ctop.ps1 script for easy ctop launching."
        
        Write-ColorOutput Green "`nctop setup complete! You can now use:"
        Write-ColorOutput White "  .\scripts\run-ctop.ps1"
        Write-ColorOutput White "  .\scripts\ctop-setup.ps1 -Run"
        Write-ColorOutput White "  .\scripts\docker-monitoring.ps1 -CTop"
        
    } catch {
        Write-ColorOutput Red "Error setting up ctop: $_"
    }
}

function Start-CTop {
    Show-Header "STARTING CTOP CONTAINER MONITOR"
    Write-ColorOutput Green "Launching ctop for real-time container monitoring..."
    Write-ColorOutput Yellow "Press 'q' to quit ctop when done monitoring."
    Write-ColorOutput Yellow "Use arrow keys to navigate, 's' to sort by different columns."
    
    try {
        # Check if ctop container is already running
        $existingCtop = docker ps -q -f name=ctop
        if ($existingCtop) {
            Write-ColorOutput Yellow "ctop is already running. Stopping existing instance..."
            docker stop ctop
        }
        
        # Start ctop
        docker run --rm -ti --name ctop --net host `
            -v /var/run/docker.sock:/var/run/docker.sock `
            quay.io/vektorlab/ctop:latest
            
    } catch {
        Write-ColorOutput Red "Error starting ctop: $_"
        Write-ColorOutput Yellow "Make sure Docker is running and you have permission to access the Docker socket."
    }
}

function Remove-CTop {
    Show-Header "REMOVING CTOP"
    Write-ColorOutput Green "Cleaning up ctop setup..."
    
    try {
        # Stop any running ctop container
        $existingCtop = docker ps -q -f name=ctop
        if ($existingCtop) {
            Write-ColorOutput Yellow "Stopping running ctop container..."
            docker stop ctop
        }
        
        # Remove ctop image
        Write-ColorOutput Cyan "Removing ctop image..."
        docker rmi quay.io/vektorlab/ctop:latest
        
        # Remove run script
        if (Test-Path "scripts/run-ctop.ps1") {
            Remove-Item "scripts/run-ctop.ps1"
            Write-ColorOutput Green "Removed run-ctop.ps1 script."
        }
        
        Write-ColorOutput Green "ctop cleanup complete!"
        
    } catch {
        Write-ColorOutput Red "Error removing ctop: $_"
    }
}

function Show-Usage {
    Write-ColorOutput Cyan "CTOP Container Monitor Setup Script"
    Write-ColorOutput Cyan "Usage: .\ctop-setup.ps1 [options]"
    Write-ColorOutput White "`nOptions:"
    Write-ColorOutput White "  -Install    Install and setup ctop"
    Write-ColorOutput White "  -Run        Run ctop container monitor"
    Write-ColorOutput White "  -Remove     Remove ctop and cleanup"
    Write-ColorOutput White "`nExamples:"
    Write-ColorOutput White "  .\ctop-setup.ps1 -Install    # Setup ctop"
    Write-ColorOutput White "  .\ctop-setup.ps1 -Run        # Start monitoring"
    Write-ColorOutput White "  .\ctop-setup.ps1 -Remove     # Cleanup"
}

# Main execution logic
if ($Install) {
    Install-CTop
} elseif ($Run) {
    Start-CTop
} elseif ($Remove) {
    Remove-CTop
} else {
    Show-Usage
}
