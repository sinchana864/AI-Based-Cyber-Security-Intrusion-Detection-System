@echo off
REM Script to find local IP address and create .env.local file for mobile testing

echo Finding your local IP address...
echo.

REM Get IP address from ipconfig
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| find "IPv4 Address"') do (
    set "ip=%%a"
)

REM Trim whitespace
setlocal enabledelayedexpansion
set "ip=!ip:~1!"

echo Your Local IP Address: %ip%
echo.

echo To enable mobile testing:
echo.
echo 1. Create a file named ".env.local" in the project root
echo 2. Add the following lines:
echo.
echo VITE_API_URL=http://%ip%:3001/api
echo VITE_SOCKET_SERVER_URL=http://%ip%:3001
echo.
echo 3. Save the file and restart the development server
echo 4. On your mobile device, visit: http://%ip%:5173
echo.
echo Press any key to continue...
pause >nul
