@echo off
setlocal
if exist "%~dp0config.bat" call "%~dp0config.bat"
if not defined MAX_CTX set MAX_CTX=8192

set BIN=%~dp0bin
set MODEL=%~dp0models\Qwen3.6-35B-A3B-UD-IQ4_XS.gguf

if not exist "%MODEL%" (
  echo ERROR: model not found: %MODEL%
  echo Download it into "%~dp0models"  - see MODELS.md
  exit /b 1
)

"%BIN%\llama-server.exe" ^
  -m "%MODEL%" ^
  -dev Vulkan0 ^
  -ngl 999 ^
  -fa on ^
  -c %MAX_CTX% ^
  -b 512 ^
  -ub 256 ^
  -t 8 ^
  --host 127.0.0.1 ^
  --port 8080 ^
  --alias qwen3.6 ^
  --metrics ^
  -ctk q8_0 ^
  -ctv q8_0

endlocal
