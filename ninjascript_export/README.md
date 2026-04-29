# NinjaCopy Hub - Indicator Installation Guide

Este directorio contiene el script en C# necesario para instalar el puente local en tu NinjaTrader 8.

## Instrucciones de Instalación

1.  Abre **NinjaTrader 8** y ve al **Control Center**.
2.  Dirígete a **New -> NinjaScript Editor**.
3.  En el panel derecho del editor, haz clic derecho sobre la carpeta **Indicators** y selecciona **New Indicator**.
4.  Nombra el Indicator como `NinjaCopyHubBridge` y dale a **Generate**.
5.  Abre el archivo `NinjaCopyHubBridge.cs` que acabas de crear en el editor de NinjaTrader.
6.  Abre el archivo `NinjaCopyHubBridge.cs` que está en esta misma carpeta (`ninjascript_export/NinjaCopyHubBridge.cs`) con un editor de texto (como el bloc de notas o VS Code).
7.  **Copia todo el contenido** de nuestro archivo y **pégalo** en el editor de NinjaTrader, reemplazando el código generado automáticamente.
8.  Haz clic en el botón de compilar (**Compile** - icono de tuerca amarillo) en la barra superior o presiona `F5`.
9.  Si escuchas el sonido de compilación exitosa de NinjaTrader, el indicador está listo.
10. Abre cualquier gráfico (Chart), haz clic derecho, selecciona **Indicators...**, busca `NinjaCopyHub WebSocket Bridge`, haz doble clic para añadirlo abajo a *Configured* y dale **OK**.

## Uso

*   El script ahora se ejecuta como un Indicador en un gráfico.
*   En el código, la cuenta maestra por defecto es `Sim101`. Si tu cuenta principal tiene otro nombre, cambia el valor de `masterAccountName` en el script antes de compilar.
*   Asegúrate de iniciar el Dashboard (React) y el servidor puente (Node.js) **antes** o **durante** el inicio de NinjaTrader para que el WebSocket se conecte correctamente.

## Lanzador Rápido (Windows)

En la raíz de tu proyecto ahora encontrarás un archivo llamado `lanzador_ninjacopy.bat`.
1. Para iniciar todo el sistema (Backend + Frontend + Navegador) con un solo clic, simplemente haz doble clic en este archivo.
2. **Tip para tu Escritorio:** Puedes hacer clic derecho sobre `lanzador_ninjacopy.bat`, seleccionar **"Enviar a -> Escritorio (crear acceso directo)"**. Luego, en tu escritorio, puedes hacer clic derecho al acceso directo, ir a **Propiedades -> Cambiar ícono** y ponerle una imagen profesional para tu uso diario.
