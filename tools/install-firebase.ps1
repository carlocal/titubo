# Tubo - installa lo strumento Firebase senza installare nulla nel sistema:
# Node.js portatile (zip ufficiale, impronta SHA-256 verificata) + firebase-tools, in %LOCALAPPDATA%\tubo-tools.
# Percorso corto apposta: Windows non gestisce percorsi oltre 260 caratteri.
# Uso: powershell -ExecutionPolicy Bypass -File tools\install-firebase.ps1
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
$version = "v22.12.0"   # Node.js LTS
$dir = Join-Path $env:LOCALAPPDATA "tubo-tools"
New-Item -ItemType Directory -Force $dir | Out-Null

if (-not (Test-Path "$dir\node\node.exe")) {
    $zip = "$dir\node.zip"
    Write-Output "Scarico Node.js $version..."
    Invoke-WebRequest "https://nodejs.org/dist/$version/node-$version-win-x64.zip" -OutFile $zip -UseBasicParsing
    $sums = (Invoke-WebRequest "https://nodejs.org/dist/$version/SHASUMS256.txt" -UseBasicParsing).Content
    $expected = (($sums -split "`n") | Where-Object { $_ -match "node-$version-win-x64.zip" }).Split(" ")[0]
    $actual = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
    if ($expected -ne $actual) { Remove-Item $zip; throw "Impronta SHA-256 diversa: file scartato." }
    Expand-Archive $zip -DestinationPath $dir -Force
    Remove-Item $zip
    Rename-Item "$dir\node-$version-win-x64" "node"
}

$env:PATH = "$dir\node;$env:PATH"
if (-not (Test-Path "$dir\fb\node_modules\.bin\firebase.cmd")) {
    Write-Output "Installo firebase-tools..."
    & "$dir\node\npm.cmd" install --prefix "$dir\fb" firebase-tools --no-fund --no-audit --loglevel=error
    if ($LASTEXITCODE -ne 0) { throw "Installazione di firebase-tools fallita" }
}
& "$dir\fb\node_modules\.bin\firebase.cmd" --version
Write-Output "Pronto. Ora: tools\firebase.cmd login"
