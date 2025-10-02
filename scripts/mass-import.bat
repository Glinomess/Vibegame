@echo off
REM Mass Import Script for Pack Files (Windows)
REM Usage: scripts\mass-import.bat [server_url] [packs_directory]
REM Example: scripts\mass-import.bat http://localhost:8787 packs\

setlocal enabledelayedexpansion

REM Default values
set SERVER_URL=%1
if "%SERVER_URL%"=="" set SERVER_URL=http://localhost:8787
set PACKS_DIR=%2
if "%PACKS_DIR%"=="" set PACKS_DIR=packs
set API_ENDPOINT=%SERVER_URL%/api/admin/questions/import

echo 🚀 Starting mass import of pack files...
echo Server: %SERVER_URL%
echo Packs directory: %PACKS_DIR%
echo.

REM Check if packs directory exists
if not exist "%PACKS_DIR%" (
    echo ❌ Error: Packs directory '%PACKS_DIR%' does not exist
    exit /b 1
)

REM Check if jq is installed
jq --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Error: jq is required but not installed. Please install jq first.
    echo Download from: https://stedolan.github.io/jq/download/
    echo Or use chocolatey: choco install jq
    exit /b 1
)

REM Count total files
set TOTAL_FILES=0
for %%f in ("%PACKS_DIR%\pack_*.json") do set /a TOTAL_FILES+=1

if %TOTAL_FILES%==0 (
    echo ⚠️  No pack_*.json files found in '%PACKS_DIR%'
    exit /b 0
)

echo 📦 Found %TOTAL_FILES% pack files to import
echo.

REM Initialize counters
set SUCCESS_COUNT=0
set ERROR_COUNT=0
set TOTAL_QUESTIONS=0

REM Process each pack file
for %%f in ("%PACKS_DIR%\pack_*.json") do (
    set FILENAME=%%~nxf
    echo 📁 Importing !FILENAME!...
    
    REM Make the API call and save response to temp file
    curl -s -X POST "%API_ENDPOINT%" -H "Content-Type: application/json" --data-binary "@%%f" > temp_response.json 2>nul
    
    REM Check if curl command succeeded
    if errorlevel 1 (
        echo ❌ Failed to connect to server
        set /a ERROR_COUNT+=1
        goto :continue
    )
    
    REM Parse response with jq
    jq . temp_response.json >nul 2>&1
    if errorlevel 1 (
        echo ❌ Invalid response from server:
        type temp_response.json
        set /a ERROR_COUNT+=1
        goto :continue
    )
    
    REM Extract values from response
    for /f "tokens=*" %%i in ('jq -r ".inserted // 0" temp_response.json') do set INSERTED=%%i
    for /f "tokens=*" %%i in ('jq -r ".errors // [] | length" temp_response.json') do set ERRORS=%%i
    
    if !INSERTED! gtr 0 (
        echo ✅ Successfully imported !INSERTED! questions
        set /a SUCCESS_COUNT+=1
        set /a TOTAL_QUESTIONS+=!INSERTED!
    ) else (
        echo ⚠️  No questions imported
    )
    
    if !ERRORS! gtr 0 (
        echo ⚠️  !ERRORS! validation errors found
        jq -r ".errors[]? | \"  - \" + (.index | tostring) + \": \" + .msg" temp_response.json
    )
    
    REM Show pack catalog ID if present
    for /f "tokens=*" %%i in ('jq -r ".packCatalogId // empty" temp_response.json 2>nul') do (
        if not "%%i"=="" (
            echo 📋 Pack catalog ID: %%i
        )
    )
    
    :continue
    echo.
)

REM Clean up temp file
if exist temp_response.json del temp_response.json

REM Summary
echo 📊 Import Summary:
echo ✅ Successful imports: %SUCCESS_COUNT%
echo ❌ Failed imports: %ERROR_COUNT%
echo 📦 Total questions imported: %TOTAL_QUESTIONS%

if %ERROR_COUNT%==0 (
    echo 🎉 All imports completed successfully!
    exit /b 0
) else (
    echo ⚠️  Some imports failed. Check the output above for details.
    exit /b 1
)

