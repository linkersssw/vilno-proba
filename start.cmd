@echo off
cd /d "%~dp0"
curl -s -o nul http://127.0.0.1:5190 && (start "" http://127.0.0.1:5190 & exit /b)
if not exist node_modules call npm install
call npm run dev
pause
