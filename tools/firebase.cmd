@echo off
rem Tubo - lancia lo strumento Firebase installato in %LOCALAPPDATA%\tubo-tools (Node portatile + firebase-tools).
rem Uso: tools\firebase.cmd login   |   tools\firebase.cmd deploy --project ID --only hosting,firestore:rules
set "TUBO_TOOLS=%LOCALAPPDATA%\tubo-tools"
if not exist "%TUBO_TOOLS%\fb\node_modules\.bin\firebase.cmd" (
  echo Strumento Firebase non trovato in %TUBO_TOOLS%. Vedi README, passo 5.
  exit /b 1
)
set "PATH=%TUBO_TOOLS%\node;%PATH%"
call "%TUBO_TOOLS%\fb\node_modules\.bin\firebase.cmd" %*
