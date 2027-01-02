@echo off
rem Double-click to install (first time) and run Arsip Digital.
title Arsip Digital
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed. Get the LTS version from https://nodejs.org and try again.
) else (
  node scripts\start.mjs
)
pause
