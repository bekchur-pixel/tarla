@echo off
cd /d "%~dp0"
if not exist node_modules\.bin\tsx.cmd (
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
echo Tarla: http://localhost:3000
call npm run dev
pause
