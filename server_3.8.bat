@echo off
setlocal
if exist "%~dp0config.bat" call "%~dp0config.bat"
if not defined MAX_CTX set MAX_CTX=98304
if not defined UPSTREAM_KEY set UPSTREAM_KEY=change-me

set BIN=%~dp0bin
set MODEL=%~dp0models\Qwen3.8-27B-Uncensored-Q4_K_M.gguf
set MMPROJ=%~dp0models\mmproj-Qwen3.8-27B-Uncensored-f16.gguf

if not exist "%MODEL%" (
  echo ERROR: model not found: %MODEL%
  echo Download it into "%~dp0models"  - see MODELS.md
  exit /b 1
)
if not exist "%MMPROJ%" (
  echo ERROR: vision projector not found: %MMPROJ%
  echo Download it into "%~dp0models"  - see MODELS.md
  exit /b 1
)

"%BIN%\llama-server.exe" ^
  -m "%MODEL%" ^
  -mm "%MMPROJ%" ^
  -dev Vulkan0 ^
  -ngl 999 ^
  -fa on ^
  -c %MAX_CTX% ^
  -t 8 ^
  --parallel 1 ^
  --host 127.0.0.1 ^
  --port 8081 ^
  --alias qwen3.8-uncensored ^
  --image-min-tokens 1024 ^
  -ctk q8_0 ^
  -ctv q8_0 ^
  --api-key %UPSTREAM_KEY%

endlocal
