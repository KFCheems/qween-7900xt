@echo off
rem ============================================================
rem  Local config template.
rem  Copy this file to config.bat and fill in YOUR OWN key(s).
rem  config.bat is git-ignored, so your secret never gets pushed.
rem ============================================================

rem Client-facing Bearer token for the public proxy (port 8080)
rem Keep this private - it is the password users must send.
set AUTH_TOKEN=REPLACE_WITH_YOUR_OWN_TOKEN

rem API key sent to the upstream llama-server (port 8081).
rem Use a different value from AUTH_TOKEN for extra safety.
set UPSTREAM_KEY=REPLACE_WITH_YOUR_OWN_TOKEN

rem Model context window (tokens). The proxy auto-compresses
rem long conversations against this limit.  Matches -c in server_3.8.bat.
set MAX_CTX=98304
