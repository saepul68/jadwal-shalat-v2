@echo off
chcp 65001 >nul
title Kiosk Jadwal Shalat - Server
cd /d "%~dp0"

echo ==================================================
echo  MEMULAI KIOSK JADWAL SHALAT...
echo ==================================================
echo.

where py >nul 2>&1
if %errorlevel%==0 (
    echo [INFO] Menjalankan server dengan Python Launcher...
    py app.py
    goto :end
)

where python >nul 2>&1
if %errorlevel%==0 (
    echo [INFO] Menjalankan server dengan Python...
    python app.py
    goto :end
)

echo [INFO] Python tidak ditemukan di PC ini.
echo [INFO] Menjalankan server bawaan Windows PowerShell (tanpa perlu install apapun)...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-server.ps1"

:end
echo.
pause
