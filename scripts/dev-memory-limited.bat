@echo off
echo Starting development server with memory limits...

REM Set memory limits
set NODE_OPTIONS=--max-old-space-size=1024

REM Start client with memory limit
start "Client" cmd /c "set NODE_OPTIONS=--max-old-space-size=1024 && pnpm vite"

REM Start server with memory limit  
start "Server" cmd /c "set NODE_OPTIONS=--max-old-space-size=512 && pnpm -C server dev"

echo Both servers started with memory limits:
echo - Client: 1GB limit
echo - Server: 512MB limit
echo.
echo Press any key to stop all servers...
pause > nul

REM Kill all node processes
taskkill /f /im node.exe
taskkill /f /im cmd.exe /fi "WINDOWTITLE eq Client*"
taskkill /f /im cmd.exe /fi "WINDOWTITLE eq Server*"

