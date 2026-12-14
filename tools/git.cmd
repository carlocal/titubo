@echo off
rem Tuboti - Git portatile (vedi tools\install-git.ps1); usa gh per le credenziali GitHub.
set "TT=%LOCALAPPDATA%\tubo-tools"
set "PATH=%TT%\git\cmd;%TT%\gh\bin;%PATH%"
"%TT%\git\cmd\git.exe" %*
