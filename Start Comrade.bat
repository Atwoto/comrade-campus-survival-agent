@echo off
title Comrade - starting up...
set "SYS=%SystemRoot%\System32"
echo.
echo   COMRADE - Your offline campus survival agent
echo   ============================================
echo.

rem Start Ollama if it is not already running
"%SYS%\tasklist.exe" /FI "IMAGENAME eq ollama.exe" 2>nul | "%SYS%\find.exe" /I "ollama.exe" >nul
if errorlevel 1 (
    echo   Starting Ollama...
    start "" "%LOCALAPPDATA%\Programs\Ollama\ollama app.exe"
    "%SYS%\timeout.exe" /t 8 /nobreak >nul
)

rem Start the Comrade server only if it is not already running on port 3123
"%SYS%\netstat.exe" -ano | "%SYS%\find.exe" ":3123" | "%SYS%\find.exe" "LISTENING" >nul
if errorlevel 1 (
    echo   Starting Comrade server...
    start "Comrade Server" /min node "%~dp0server.js"
    "%SYS%\timeout.exe" /t 3 /nobreak >nul
) else (
    echo   Comrade server is already running.
)

echo   Opening Comrade in your browser...
start "" http://localhost:3123

echo.
echo   Comrade is running! You can minimise this window.
echo   (Closing the "Comrade Server" window stops the app.)
echo.
pause
