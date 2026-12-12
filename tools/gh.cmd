@echo off
rem TuboTV - GitHub CLI portatile (vedi tools\install-git.ps1), con il Git portatile nel PATH.
set "TT=%LOCALAPPDATA%\tubo-tools"
set "PATH=%TT%\git\cmd;%TT%\gh\bin;%PATH%"
"%TT%\gh\bin\gh.exe" %*
