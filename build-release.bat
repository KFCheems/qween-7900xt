@echo off
setlocal
rem ============================================================
rem  Build release package: portable zip + SFX setup exe
rem  Requires: 7-Zip at "C:\Program Files\7-Zip\7z.exe"
rem  Usage:    build-release.bat [version]   (default 1.0.0)
rem  Output:   dist\  - portable zip + Qween-LLM-Setup exe
rem ============================================================

set SZ="C:\Program Files\7-Zip\7z.exe"
if not exist %SZ% (
  echo ERROR: 7-Zip not found at %SZ%
  exit /b 1
)

set VER=%~1
if "%VER%"=="" set VER=1.0.0

set ROOT=%~dp0
set DIST=%ROOT%dist
set PKG=%DIST%\qween-7900xt-win64
set ZIP=%DIST%\qween-7900xt-v%VER%-win64-portable.zip
set SFX7Z=%DIST%\qween-7900xt-v%VER%-win64.7z
set SFXCFG=%ROOT%sfx-config.txt
set SFXS=%DIST%\7z.sfx
set SETUPEXE=%DIST%\Qween-LLM-Setup-v%VER%.exe

if not exist "%PKG%" mkdir "%PKG%"
if not exist "%PKG%\bin" mkdir "%PKG%\bin"

rem --- 1. copy runnable files into package ---
copy /y "%ROOT%bin\*.*" "%PKG%\bin\" >nul
for %%f in (proxy.js start_public.bat server.bat server_3.8.bat server_more.bat proxy.bat stop_public.bat chat.bat bench.bat setup.bat config.example.bat README.md MODELS.md QUICKSTART.txt) do (
  if exist "%ROOT%%%f" copy /y "%ROOT%%%f" "%PKG%\" >nul
)

rem --- 2. portable zip ---
if exist "%ZIP%" del "%ZIP%"
%SZ% a -tzip -mx=9 "%ZIP%" "%PKG%\*" >nul
echo [OK] zip: %ZIP%

rem --- 3. SFX setup exe ---
if exist "%SFX7Z%" del "%SFX7Z%"
%SZ% a -t7z -mx=9 "%SFX7Z%" "%PKG%\*" >nul
copy /y "C:\Program Files\7-Zip\7z.sfx" "%SFXS%" >nul
copy /b "%SFXS%" + "%SFX7Z%" + "%SFXCFG%" "%SETUPEXE%" >nul
del "%SFXS%" "%SFX7Z%" >nul 2>&1
echo [OK] setup exe: %SETUPEXE%

echo.
echo ==========================================================
echo  Build finished.
echo    %ZIP%
echo    %SETUPEXE%
echo ==========================================================
endlocal
