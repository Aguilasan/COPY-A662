=========================================================
  MANUAL DE INSTALACIÓN - COPYA662 TACTICAL HUD
=========================================================

Bienvenido a la Operación Black Box. Sigue estos sencillos 
pasos para armar tu estación de mando de Trading en NinjaTrader 8.

PASO 1: INSTALACIÓN DEL ADDON EN NINJATRADER
---------------------------------------------------------
1. Abre NinjaTrader 8.
2. En el menú superior del Control Center, ve a "Tools" (Herramientas) -> "Import" (Importar) -> "NinjaScript Add-On".
3. Selecciona el archivo .zip que contiene el puente de NinjaTrader.
   *(Nota: Si se te entregó el código fuente en la carpeta ninjascript_export, ábrelo en el NinjaScript Editor y presiona F5 para compilar).*

PASO 2: ACTIVACIÓN DEL PUENTE TÁCTICO
---------------------------------------------------------
1. Abre un gráfico de tu cuenta Maestra en NinjaTrader (ej. ES o NQ).
2. Haz clic derecho en el gráfico y selecciona "Indicators" (Indicadores).
3. Busca "CopyA662 WebSocket Bridge" en la lista y agrégalo.
4. Presiona "OK". El puente empezará a transmitir la telemetría en segundo plano.

PASO 3: INICIO DEL RADAR DE FLOTA (FRONTEND)
---------------------------------------------------------
1. Abre la carpeta donde descomprimiste todo el proyecto "COPY TRADER AGUILA".
2. Haz doble clic en el archivo llamado "START_CopyA662.bat".
3. El sistema verificará automáticamente si falta instalar algo, lo instalará (requiere Node.js instalado en tu PC), y finalmente abrirá una pestaña en tu navegador en http://localhost:8080.

¡Listo! Si el indicador en NinjaTrader está funcionando, tu terminal web pasará de "OFFLINE" a "SECURE" automáticamente.

[ REQUISITOS PREVIOS ]
- NinjaTrader 8
- Node.js instalado en tu computadora (descargar de https://nodejs.org)
