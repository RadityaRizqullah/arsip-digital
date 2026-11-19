@echo off
:: Arsip Digital — one-command setup
:: Double-click this file or run: setup.bat

title Arsip Digital Setup

:: Run PowerShell script in the same directory as this bat
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1"

echo.
pause
