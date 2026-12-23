@echo off
setlocal
set "MODE="
if /i "%~1"=="--lite" set "MODE=--lite"
chcp 65001 >nul
pushd "%~dp0" || exit /b 1
set "EXE=.venv\Scripts\python.exe"
if not exist clinic.py goto missing
if not exist requirements.txt goto missing
echo [1/3] Python 환경 확인 중
if exist "%EXE%" (
    "%EXE%" -c "import sys" >nul 2>&1 && goto engine
    echo 기존 .venv가 작동하지 않습니다. 새 폴더에 다시 압축을 풀어 주세요.
    goto fail
)
for %%V in (3.12 3.13 3.11 3.10) do (
    py -%%V -c "import struct,sys;sys.exit(struct.calcsize('P')!=8)" >nul 2>&1 && (
        py -%%V -m venv .venv
        goto check
    )
)
python -c "import sys;sys.exit(sys.version_info.major!=3)" >nul 2>&1 && (
    python -m venv .venv
    goto check
)
py -3 -c "import sys" >nul 2>&1 && (
    py -3 -m venv .venv
    goto check
)
echo Python을 찾지 못했습니다. Python 3.12 x64 설치 시 Add python.exe to PATH를 선택하세요.
goto fail
:check
if errorlevel 1 goto envfail
if not exist "%EXE%" goto envfail
:engine
echo [2/3] Panda3D 확인 중
"%EXE%" -c "import panda3d,panda3d.core,sys;sys.exit(panda3d.__version__!='1.10.16')" >nul 2>&1 && goto start
echo 첫 설치 중입니다. 인터넷 연결을 유지해 주세요.
"%EXE%" -m pip install --disable-pip-version-check --only-binary=:all: -r requirements.txt
if errorlevel 1 (
    echo 설치 실패. 인터넷 연결과 Python 버전을 확인하세요. 권장 버전은 3.12 x64입니다.
    goto fail
)
:start
if /i "%~1"=="--check" goto diagnose
echo [3/3] 자판기 공간 시작 중. 종료는 Esc 키입니다.
"%EXE%" -X utf8 clinic.py %MODE% 2>clinic-error.log
if errorlevel 1 (
    type clinic-error.log
    echo 실행 실패. 같은 폴더의 clinic-error.log에서 오류를 확인하세요.
    goto fail
)
popd
exit /b 0
:diagnose
echo [3/3] 화면 및 이동 검사 중입니다.
"%EXE%" -X utf8 clinic.py --test --diagnose >clinic-check.log 2>&1
if errorlevel 1 (
    type clinic-check.log
    echo 검사 실패. clinic-check.log를 확인하세요. 일반 실행도 별도로 확인해 주세요.
    goto fail
)
echo 검사 완료. checks 폴더에 시점 4개를 저장했습니다.
pause
popd
exit /b 0
:missing
echo 파일이 부족합니다. ZIP 파일을 우클릭하고 모두 압축 풀기를 선택하세요.
goto fail
:envfail
echo 환경 생성 실패. 쓰기가 가능한 새 폴더에 압축을 풀어 주세요.
:fail
pause
popd
exit /b 1
