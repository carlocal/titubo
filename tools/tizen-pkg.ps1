# TuboTV - gestore pacchetti di Tizen Studio da riga di comando, senza privilegi di amministratore
# (package-manager-cli.exe li chiede; la versione Java no).
# Uso: powershell -ExecutionPolicy Bypass -File tools\tizen-pkg.ps1 show-pkgs
#      powershell -ExecutionPolicy Bypass -File tools\tizen-pkg.ps1 install --accept-license cert-add-on
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$Args)
$root = "C:\tizen-studio"
$java = Join-Path $root "jdk\bin\java.exe"
$jar = Join-Path $root "package-manager\PackageManagerV2-cli.jar"
if (-not (Test-Path $java)) { throw "Java di Tizen Studio non trovato in $java" }
$log = Join-Path $env:LOCALAPPDATA "tubo-tools\tizen-pkg.log"
# Il gestore cerca l'SDK partendo dalla cartella in cui viene lanciato.
Push-Location (Join-Path $root "package-manager")
try { & $java -jar $jar @Args 2>&1 | Tee-Object -FilePath $log } finally { Pop-Location }
