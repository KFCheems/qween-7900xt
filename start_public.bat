@echo off
setlocal
echo [1/2] Starting llama-server (Qwen3.8 vision) on 127.0.0.1:8081 ...
start "llama-server-3.8" /min cmd /c "%~dp0server_3.8.bat"
timeout /t 5 /nobreak >nul
echo [2/2] Starting public proxy (auto-compress + vision) on 127.0.0.1:8080 ...
start "llama-public-proxy" /min cmd /c "%~dp0proxy.bat"
echo.
echo Done. Public entry: http://127.0.0.1:8080
echo Cloudflare tunnel should still point to 127.0.0.1:8080
endlocal
