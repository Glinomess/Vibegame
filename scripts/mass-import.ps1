# Mass Import Script for Pack Files (PowerShell)
# Usage: .\scripts\mass-import.ps1 [server_url] [packs_directory]
# Example: .\scripts\mass-import.ps1 http://localhost:8787 packs\

param(
    [string]$ServerUrl = "http://localhost:8787",
    [string]$PacksDir = "packs"
)

$ErrorActionPreference = "Stop"

# Colors for output
$Colors = @{
    Red = "Red"
    Green = "Green"
    Yellow = "Yellow"
    Blue = "Cyan"
}

function Write-ColorOutput {
    param(
        [string]$Message,
        [string]$Color = "White"
    )
    Write-Host $Message -ForegroundColor $Color
}

Write-ColorOutput "🚀 Starting mass import of pack files..." $Colors.Blue
Write-ColorOutput "Server: $ServerUrl" $Colors.Blue
Write-ColorOutput "Packs directory: $PacksDir" $Colors.Blue
Write-Host ""

# Check if packs directory exists
if (-not (Test-Path $PacksDir)) {
    Write-ColorOutput "❌ Error: Packs directory '$PacksDir' does not exist" $Colors.Red
    exit 1
}

# Check if jq is installed
try {
    $null = Get-Command jq -ErrorAction Stop
} catch {
    Write-ColorOutput "❌ Error: jq is required but not installed. Please install jq first." $Colors.Red
    Write-ColorOutput "Download from: https://stedolan.github.io/jq/download/" $Colors.Red
    Write-ColorOutput "Or use chocolatey: choco install jq" $Colors.Red
    exit 1
}

# Count total files
$PackFiles = Get-ChildItem -Path $PacksDir -Filter "pack_*.json"
$TotalFiles = $PackFiles.Count

if ($TotalFiles -eq 0) {
    Write-ColorOutput "⚠️  No pack_*.json files found in '$PacksDir'" $Colors.Yellow
    exit 0
}

Write-ColorOutput "📦 Found $TotalFiles pack files to import" $Colors.Blue
Write-Host ""

# Initialize counters
$SuccessCount = 0
$ErrorCount = 0
$TotalQuestions = 0

# Process each pack file
foreach ($File in $PackFiles) {
    $Filename = $File.Name
    Write-ColorOutput "📁 Importing $Filename..." $Colors.Yellow
    
    try {
        # Make the API call
        $Response = Invoke-RestMethod -Uri "$ServerUrl/api/admin/questions/import" -Method Post -ContentType "application/json" -InFile $File.FullName -ErrorAction Stop
        
        # Check if we got a valid response
        if ($Response -is [PSCustomObject]) {
            $Inserted = if ($Response.inserted) { $Response.inserted } else { 0 }
            $Errors = if ($Response.errors) { $Response.errors.Count } else { 0 }
            
            if ($Inserted -gt 0) {
                Write-ColorOutput "✅ Successfully imported $Inserted questions" $Colors.Green
                $SuccessCount++
                $TotalQuestions += $Inserted
            } else {
                Write-ColorOutput "⚠️  No questions imported" $Colors.Yellow
            }
            
            if ($Errors -gt 0) {
                Write-ColorOutput "⚠️  $Errors validation errors found" $Colors.Yellow
                foreach ($Error in $Response.errors) {
                    Write-ColorOutput "  - $($Error.index): $($Error.msg)" $Colors.Yellow
                }
            }
            
            # Show pack catalog ID if present
            if ($Response.packCatalogId) {
                Write-ColorOutput "📋 Pack catalog ID: $($Response.packCatalogId)" $Colors.Blue
            }
        } else {
            Write-ColorOutput "❌ Invalid response from server" $Colors.Red
            $ErrorCount++
        }
    } catch {
        Write-ColorOutput "❌ Failed to import $Filename : $($_.Exception.Message)" $Colors.Red
        $ErrorCount++
    }
    
    Write-Host ""
}

# Summary
Write-ColorOutput "📊 Import Summary:" $Colors.Blue
Write-ColorOutput "✅ Successful imports: $SuccessCount" $Colors.Green
Write-ColorOutput "❌ Failed imports: $ErrorCount" $Colors.Red
Write-ColorOutput "📦 Total questions imported: $TotalQuestions" $Colors.Blue

if ($ErrorCount -eq 0) {
    Write-ColorOutput "🎉 All imports completed successfully!" $Colors.Green
    exit 0
} else {
    Write-ColorOutput "⚠️  Some imports failed. Check the output above for details." $Colors.Yellow
    exit 1
}

