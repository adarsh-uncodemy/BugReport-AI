@echo off
setlocal
cd /d "%~dp0"

echo.
echo  ======================================
echo       BugReport AI - Quick Start
echo  ======================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found. Install Node.js 20.19+ or 22.12+ from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Installing project dependencies...
  call npm install
  if errorlevel 1 goto failed
) else (
  echo [1/3] Dependencies already installed.
)

if not exist "%LOCALAPPDATA%\ms-playwright" (
  echo [2/3] Installing the Playwright Chromium browser...
  call npm run setup:browser
  if errorlevel 1 goto failed
) else (
  echo [2/3] Playwright browser cache found.
)

echo [3/3] Starting BugReport AI...
echo Open http://localhost:5173 in your browser.
echo.
call npm run dev
goto end

:failed
echo.
echo Setup failed. Check the error above, verify your internet connection, and try again.
pause
exit /b 1

:end
endlocal
