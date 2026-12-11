# Tubo - crea il pacchetto per la TV (Tubo.wgt) e, se indichi l'IP, lo installa e lo avvia.
# Uso:
#   powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1                       (solo pacchetto)
#   powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -TvIp 192.168.1.50    (pacchetto + installazione)
# Serve Tizen Studio con "Samsung Certificate Extension" e un profilo certificato (guida, passo 6).
param(
    [string]$TvIp = "",
    [string]$CertProfile = "Tubo",
    [string]$TizenHome = "C:\tizen-studio"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$build = Join-Path $root "tizen\build"
$tizen = Join-Path $TizenHome "tools\ide\bin\tizen.bat"
$sdb = Join-Path $TizenHome "tools\sdb.exe"

# --- 1. Copia i file dell'app TV --- #
if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force (Join-Path $build "common") | Out-Null
Copy-Item (Join-Path $root "web\tv\*") $build
Get-ChildItem (Join-Path $root "web\common") -File | Where-Object { $_.Name -ne "config.example.js" } |
    Copy-Item -Destination (Join-Path $build "common")
Copy-Item (Join-Path $root "web\player.html") $build   # serve solo in modalità prova
Copy-Item (Join-Path $root "tizen\config.xml") $build
Copy-Item (Join-Path $root "tizen\icon.png") $build

# Una chiave YouTube diversa per la TV (facoltativa): tizen\config.tv.js sostituisce config.js.
$tvConfig = Join-Path $root "tizen\config.tv.js"
if (Test-Path $tvConfig) { Copy-Item $tvConfig (Join-Path $build "common\config.js") -Force }

# Nel pacchetto "common" sta accanto a index.html, non una cartella sopra.
foreach ($f in @("index.html", "style.css")) {
    $p = Join-Path $build $f
    $text = [IO.File]::ReadAllText($p).Replace("../common/", "common/")
    [IO.File]::WriteAllText($p, $text, (New-Object Text.UTF8Encoding $false))
}
$appJs = Join-Path $build "app.js"
[IO.File]::WriteAllText($appJs, [IO.File]::ReadAllText($appJs).Replace('"../player.html"', '"player.html"'), (New-Object Text.UTF8Encoding $false))

$cfg = [IO.File]::ReadAllText((Join-Path $build "common\config.js"))
if ($cfg -notmatch 'tvClientId:\s*"[^"]+"') {
    Write-Warning "config.tv.js senza client Google per la TV: la TV funzionerà solo in modalità prova (dati finti)."
}
if ($cfg -notmatch 'playerUrl:\s*"https://[^"]+"') {
    Write-Warning "config.tv.js senza playerUrl HTTPS: i video veri di YouTube daranno errore 153."
}

# --- 2. Pacchetto firmato --- #
if (-not (Test-Path $tizen)) { throw "Non trovo Tizen Studio in $TizenHome (vedi guida, passo 6)." }
& $tizen package -t wgt -s $CertProfile -- $build
if ($LASTEXITCODE -ne 0) { throw "Creazione del pacchetto fallita (profilo certificato '$CertProfile' esiste?)." }
$wgt = Get-ChildItem $build -Filter *.wgt | Select-Object -First 1
Write-Output "Pacchetto pronto: $($wgt.FullName)"

# --- 3. Installazione sulla TV --- #
if ($TvIp) {
    $serial = "${TvIp}:26101"
    & $sdb connect $TvIp
    & $tizen install -n $wgt.Name -s $serial -- $build
    if ($LASTEXITCODE -ne 0) { throw "Installazione fallita: la TV è accesa, in modalità sviluppatore e con l'IP del PC giusto?" }
    & $tizen run -p "TuboKids01.Tubo" -s $serial
    Write-Output "Tubo installata e avviata sulla TV $TvIp"
}
