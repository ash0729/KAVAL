@echo off
setlocal
title KAVAL
cd /d "%~dp0"
set "PY=.venv\Scripts\python.exe"
if exist "%PY%" goto check

echo.
echo   First start. KAVAL is setting itself up. This happens only once.
set "FIND="
py -3 -c "import sys;sys.exit(sys.version_info<(3,12))" >nul 2>&1 && set "FIND=py -3"
if not defined FIND python -c "import sys;sys.exit(sys.version_info<(3,12))" >nul 2>&1 && set "FIND=python"
if not defined FIND goto nopython
%FIND% -m venv .venv
if errorlevel 1 goto failed

:check
"%PY%" scripts\setup_check.py >nul 2>&1
if %errorlevel%==0 goto run
if %errorlevel%==2 goto browser
echo   Getting the parts KAVAL needs. Please keep the internet on.
"%PY%" -m pip install --disable-pip-version-check -q -r core\requirements.txt
if errorlevel 1 goto failed
"%PY%" scripts\setup_check.py >nul 2>&1
if %errorlevel%==0 goto run
:browser
echo   Getting the test browser that checks websites.
"%PY%" -m playwright install --only-shell chromium
if errorlevel 1 goto failed

:run
"%PY%" -m core.service %*
if errorlevel 1 goto failed
exit /b 0

:nopython
echo.
echo   Python 3.12 or newer is needed. Get it free from python.org, then start KAVAL again.
goto other
:failed
echo.
echo   KAVAL could not start. The lines above say why.
:other
echo   You can still open KAVAL-Demo.html. It works without setting anything up.
echo.
if not defined KAVAL_NO_PAUSE pause
exit /b 1
