@echo off
cd /d "%~dp0"
set "runtime=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%runtime%" set "runtime=node"
powershell -NoProfile -Command "try { (Invoke-RestMethod http://127.0.0.1:48123/status -TimeoutSec 2).ready | Out-Null } catch {exit 1}"
if not errorlevel 1 goto abrir
start "Lia - Cierra esta ventana para detener el servidor" /min "%runtime%" server.cjs
timeout /t 2 /nobreak >nul
:abrir
start "" http://127.0.0.1:48123/

