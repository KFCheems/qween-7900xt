@echo off
setlocal
echo ==========================================================
echo  Setup - verify this clone is ready to run
echo ==========================================================

if exist "%~dp0bin\llama-server.exe" goto bin_ok
echo [ERROR] bin\llama-server.exe is missing.
echo         This repo ships prebuilt binaries in bin\.
echo         Re-clone if it is missing - it is git-tracked.
exit /b 1
:bin_ok
echo [OK]   prebuilt binaries found in bin\

if exist "%~dp0config.bat" goto cfg_ok
echo [WARN] config.bat not found - creating from example...
copy "%~dp0config.example.bat" "%~dp0config.bat" >nul
echo        Now edit config.bat to set your own API key.
goto cfg_done
:cfg_ok
echo [OK]   config.bat found
:cfg_done

if not exist "%~dp0models" mkdir "%~dp0models"
if not exist "%~dp0logs" mkdir "%~dp0logs"

echo.
echo  Models you still need to download - see MODELS.md
echo  Put them into "%~dp0models":
echo    - Qwen3.6-35B-A3B-UD-IQ4_XS.gguf            ~17.7 GB
echo    - Qwen3.8-27B-Uncensored-Q4_K_M.gguf        ~16.8 GB
echo    - mmproj-Qwen3.8-27B-Uncensored-f16.gguf    ~0.93 GB
echo.

if exist "%~dp0models\Qwen3.8-27B-Uncensored-Q4_K_M.gguf" goto m_ok
echo [!!!!] main model - Qwen3.8 - NOT found, download it first
goto m_done
:m_ok
echo [OK]   main model - Qwen3.8 - found
:m_done

echo.
echo  Done. You can now run:
echo    start_public.bat   - full public stack - proxy + Qwen3.8 vision
echo    server.bat         - local Qwen3.6 server on 127.0.0.1:8080
echo    chat.bat           - interactive local chat - Qwen3.6
echo    bench.bat          - performance benchmark
echo.
endlocal
