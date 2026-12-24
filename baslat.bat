@echo off
title Kaybeden Kural Koyar
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js gerekli: https://nodejs.org
  pause
  exit /b 1
)
if not exist node_modules call npm install --omit=dev
node server/index.js --davet --ac
pause
