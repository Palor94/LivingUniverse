@echo off
cd /d "%~dp0"
set "LIVING_UNIVERSE_DATA=%USERPROFILE%\AppData\Local\LivingUniverse\desktop-catalogue"
set "LIVING_UNIVERSE_PRIVATE_NODE=node"
where node >nul 2>nul
if errorlevel 1 set "LIVING_UNIVERSE_PRIVATE_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%LIVING_UNIVERSE_PRIVATE_NODE%" app/setup-private.mjs
pause
