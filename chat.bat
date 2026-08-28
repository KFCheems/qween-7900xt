@echo off
setlocal
set BIN=%~dp0bin
set MODEL=%~dp0models\Qwen3.6-35B-A3B-UD-IQ4_XS.gguf

if not exist "%MODEL%" (
  echo ERROR: model not found: %MODEL%
  echo Download it into "%~dp0models"  - see MODELS.md
  exit /b 1
)

"%BIN%\llama-cli.exe" -m "%MODEL%" -dev Vulkan0 -ngl 999 -fa on -c 8192 -t 8 --temp 0.7 --repeat-penalty 1.1 -cnv
endlocal
