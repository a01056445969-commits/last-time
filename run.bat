@echo off
setlocal
pushd "%~dp0" || exit /b 1
py -3 -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if not errorlevel 1 (
 py -3 -X utf8 app.py
 goto done
)
python -c "import sys;sys.exit(sys.version_info < (3,10))" >nul 2>&1
if errorlevel 1 (
 echo Install Python 3.12 with Add python.exe to PATH, then try again.
 pause
 exit /b 1
)
python -X utf8 app.py
:done
if errorlevel 1 pause
popd
