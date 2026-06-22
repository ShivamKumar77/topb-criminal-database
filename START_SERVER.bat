@echo off
title ToPB Criminal Database Server
color 0A
echo.
echo  ====================================================
echo   ToPB Criminal Database - Sasaram Post
echo  ====================================================
echo.

REM Check if Node.js is installed
node --version >nul 2>&1
IF ERRORLEVEL 1 (
    color 0C
    echo  ERROR: Node.js is not installed!
    echo.
    echo  Please download and install Node.js from:
    echo  https://nodejs.org
    echo.
    pause
    exit /b 1
)

REM Install dependencies if node_modules doesn't exist
IF NOT EXIST "node_modules\" (
    echo  Installing dependencies...
    npm install
    echo.
)

echo  Starting server...
echo.
echo  Access the app at: http://localhost:3000
echo  Default login:     admin / admin123
echo.
echo  Press Ctrl+C to stop the server.
echo  ====================================================
echo.

node server.js
pause
