@echo off
setlocal
echo Stopping public proxy (port 8080) and llama-server (port 8081) ...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8080 ^| findstr LISTENING') do (
  taskkill /F /PID %%a >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8081 ^| findstr LISTENING') do (
  taskkill /F /PID %%a >nul 2>&1
)
echo Done.
endlocal
