# TuboTV - installa Tizen Studio 6.1 (con IDE, serve il Certificate Manager) in C:\tizen-studio, senza finestre.
# Eseguendolo accetti le licenze Tizen SDK e Samsung (opzione --accept-license).
# Uso: powershell -ExecutionPolicy Bypass -File tools\install-tizen.ps1
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$target = "C:\tizen-studio"
$dl = Join-Path $env:LOCALAPPDATA "tubo-tools\tizen-installer"
$exe = Join-Path $dl "web-ide_Tizen_Studio_6.1_windows-64.exe"

if (-not (Test-Path "$target\tools\ide\bin\tizen.bat")) {
    New-Item -ItemType Directory -Force $dl | Out-Null
    if (-not (Test-Path $exe)) {
        Write-Output "Scarico Tizen Studio 6.1..."
        Invoke-WebRequest "https://download.tizen.org/sdk/Installer/tizen-studio_6.1/web-ide_Tizen_Studio_6.1_windows-64.exe" -OutFile $exe -UseBasicParsing
    }
    Write-Output "Installo in $target (qualche minuto)..."
    $p = Start-Process -FilePath $exe -ArgumentList "--accept-license", $target -Wait -PassThru
    if ($p.ExitCode -ne 0) { throw "Installer Tizen terminato con codice $($p.ExitCode)" }
}
if (-not (Test-Path "$target\tools\ide\bin\tizen.bat")) { throw "Tizen Studio non risulta installato in $target" }
Write-Output "Tizen Studio installato in $target"
