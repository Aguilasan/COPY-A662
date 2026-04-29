@echo off
title COPYA662 - COMMAND CENTER
color 0A

echo ===================================================
echo             COPYA662 TACTICAL HUD ONLINE
echo ===================================================
echo.
echo [SISTEMA] Iniciando secuencias de arranque...
echo [SISTEMA] Verificando dependencias...
echo.

:: Verifica e instala dependencias si es necesario
cd frontend
if not exist "node_modules\" (
    echo [!] Modulos de combate no encontrados. Iniciando ensamblaje...
    call npm install
)

if not exist "dist\" (
    echo [!] Compilando interfaz tactica...
    call npm run build
)

:: Abre el navegador despues de 2 segundos en segundo plano
start "" /B cmd /c "timeout /t 2 >nul & start http://localhost:8080"

echo [HUD] Abriendo interfaz en el navegador...
echo [SERVER] Motor de telemetria ACTIVO.
echo.
echo ===================================================
echo [!] PELIGRO: NO CIERRE ESTA VENTANA.
echo [!] Para apagar el sistema CopyA662, cierre esta 
echo     ventana al finalizar su sesion de trading.
echo ===================================================
echo.

:: Inicia el servidor unificado (HTTP 8080 + WS 3000) en ESTA misma ventana
node serve.js
