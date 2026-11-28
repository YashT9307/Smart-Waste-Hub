@echo off
start "Backend" cmd /k "cd /d %~dp0backend && npm start"
timeout /t 3 >nul
start "Frontend" cmd /k "cd /d %~dp0frontend && npm run dev"
timeout /t 5 >nul
start http://localhost:5173