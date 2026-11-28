@echo off
echo ===== Smart Waste Hub - ONE TIME SETUP =====
echo Make sure MySQL is running and DB_PASSWORD is set in backend\.env
pause
cd /d "%~dp0backend"
call npm install || goto :fail
call npm run db:init || goto :fail
cd /d "%~dp0frontend"
call npm install || goto :fail
echo.
echo SETUP DONE. Now double-click start.bat
pause
exit /b 0
:fail
echo.
echo SETUP FAILED - read the message above.
pause
exit /b 1