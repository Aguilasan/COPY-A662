@echo off
title CopyA662 Server Launcher
echo ===================================================
echo   Iniciando CopyA662 Server (Backend y Frontend)
echo ===================================================
echo.

echo Levantando servidor Backend...
start "CopyA662 Backend" cmd /k "cd backend && npm run dev"

echo Levantando servidor Frontend...
start "CopyA662 Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo Esperando 3 segundos para que los servidores inicien...
timeout /t 3 /nobreak >nul

echo.
echo Abriendo Dashboard en tu navegador predeterminado...
start http://localhost:5173

exit
