@echo off
setlocal
if exist "%~dp0config.bat" call "%~dp0config.bat"
if not defined AUTH_TOKEN set AUTH_TOKEN=
if not defined UPSTREAM_KEY set UPSTREAM_KEY=%AUTH_TOKEN%
if not defined MAX_CTX set MAX_CTX=98304

set PORT=8080
set UPSTREAM=http://127.0.0.1:8081
node "%~dp0proxy.js"
endlocal
