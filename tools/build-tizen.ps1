# Tuboti - crea il pacchetto per Samsung TV (Tuboti.wgt) e, se indichi l'IP, lo installa e lo avvia.
#
# Di base crea il "guscio": una pagina minima che apre Tuboti da GitHub Pages. Così la TV si
# aggiorna da sola quando il sito cambia; il guscio va reinstallato solo se cambia lui.
# Con -Full crea invece il pacchetto con tutta l'app dentro (serve tizen\config.tv.js).
#
# Uso:
#   powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -TvIp <indirizzo IP della TV>
#   powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -AppUrl https://utente.github.io/titubo/ -TvIp ...
#   powershell -ExecutionPolicy Bypass -File tools\build-tizen.ps1 -Full -TvIp ...
# Serve Tizen Studio con "Samsung Certificate Extension" e un profilo certificato (vedi README).
param(
    [string]$TvIp = "",
    [string]$AppUrl = "",
    [switch]$Full,
    [string]$TizenBrewModule = "",   # di base: il modulo tizenbrew/ dello stesso repository
    [switch]$NoTizenBrew,            # il guscio non passa mai a TizenBrew
    [string]$CertProfile = "Tubo",
    [string]$TizenHome = "C:\tizen-studio"
)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$build = Join-Path $root "tizen\build"
$tizen = Join-Path $TizenHome "tools\ide\bin\tizen.bat"
$sdb = Join-Path $TizenHome "tools\sdb.exe"
$utf8 = New-Object Text.UTF8Encoding $false

if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force $build | Out-Null
Copy-Item (Join-Path $root "tizen\config.xml") $build
Copy-Item (Join-Path $root "tizen\icon.png") $build

if (-not $Full) {
    # --- 1a. Guscio --- #
    if (-not $AppUrl) {
        # Dal repository GitHub collegato: https://github.com/<utente>/<repo> -> https://<utente>.github.io/<repo>/
        $git = Join-Path $env:LOCALAPPDATA "tubo-tools\git\cmd\git.exe"
        if (-not (Test-Path $git)) { $git = "git" }
        $remote = & $git -C $root remote get-url origin 2>$null
        if ($remote -match "github\.com[:/]([^/]+)/([^/.]+)") { $AppUrl = "https://$($Matches[1].ToLower()).github.io/$($Matches[2])/" }
        else { throw "Indica l'indirizzo dell'app con -AppUrl (es. https://utente.github.io/titubo/)." }
    }
    if (-not $AppUrl.EndsWith("/")) { $AppUrl += "/" }
    # Modulo TizenBrew dello stesso repository: https://<utente>.github.io/<repo>/ -> gh/<utente>/<repo>@main/tizenbrew
    if (-not $TizenBrewModule -and -not $NoTizenBrew -and $AppUrl -match "^https://([^.]+)\.github\.io/([^/]+)/") {
        $TizenBrewModule = "gh/$($Matches[1])/$($Matches[2])@main/tizenbrew"
    }
    if ($NoTizenBrew) { $TizenBrewModule = "" }
    Copy-Item (Join-Path $root "tizen\shell\*") $build
    $cfgPath = Join-Path $build "shell-config.js"
    [IO.File]::WriteAllText($cfgPath, [IO.File]::ReadAllText($cfgPath).Replace("__APP_URL__", $AppUrl).Replace("__TB_MODULE__", $TizenBrewModule), $utf8)
    Write-Output "Guscio che apre: ${AppUrl}tv/"
    if ($TizenBrewModule) { Write-Output "Con TizenBrew installato apre invece il modulo: $TizenBrewModule" }
} else {
    # --- 1b. App completa dentro il pacchetto --- #
    New-Item -ItemType Directory -Force (Join-Path $build "common") | Out-Null
    Copy-Item (Join-Path $root "web\tv\*") $build
    Get-ChildItem (Join-Path $root "web\common") -File | Where-Object { $_.Name -ne "config.example.js" } |
        Copy-Item -Destination (Join-Path $build "common")
    Copy-Item (Join-Path $root "web\player.html") $build   # serve solo in modalità prova
    $tvConfig = Join-Path $root "tizen\config.tv.js"
    if (-not (Test-Path $tvConfig)) { throw "Con -Full serve tizen\config.tv.js (vedi web\common\config.example.js)." }
    Copy-Item $tvConfig (Join-Path $build "common\config.js") -Force
    # Nel pacchetto "common" sta accanto a index.html, non una cartella sopra.
    foreach ($f in @("index.html", "style.css")) {
        $p = Join-Path $build $f
        [IO.File]::WriteAllText($p, [IO.File]::ReadAllText($p).Replace("../common/", "common/"), $utf8)
    }
    $appJs = Join-Path $build "app.js"
    [IO.File]::WriteAllText($appJs, [IO.File]::ReadAllText($appJs).Replace('"../player.html"', '"player.html"'), $utf8)
    $cfg = [IO.File]::ReadAllText((Join-Path $build "common\config.js"))
    if ($cfg -notmatch 'tvClientId:\s*"[^"]+"') { Write-Warning "config.tv.js senza client Google per la TV: solo modalità prova." }
    if ($cfg -notmatch 'playerUrl:\s*"https://[^"]+"') { Write-Warning "config.tv.js senza playerUrl HTTPS: i video daranno errore 153." }
}

# --- 2. Pacchetto firmato --- #
if (-not (Test-Path $tizen)) { throw "Non trovo Tizen Studio in $TizenHome (vedi README)." }
& $tizen package -t wgt -s $CertProfile -- $build
if ($LASTEXITCODE -ne 0) { throw "Creazione del pacchetto fallita (profilo certificato '$CertProfile' esiste?)." }
$wgt = Get-ChildItem $build -Filter *.wgt | Select-Object -First 1
# Il nome del file viene dal nome dell'app (con l'accento): lo rendiamo semplice per sdb.
if ($wgt.Name -ne "Tuboti.wgt") {
    Remove-Item (Join-Path $build "Tuboti.wgt") -ErrorAction SilentlyContinue
    $wgt = Rename-Item $wgt.FullName "Tuboti.wgt" -PassThru
}
Write-Output "Pacchetto pronto: $($wgt.FullName)"

# --- 3. Installazione sulla TV --- #
if ($TvIp) {
    $serial = "${TvIp}:26101"
    & $sdb connect $TvIp
    & $tizen install -n $wgt.Name -s $serial -- $build
    if ($LASTEXITCODE -ne 0) { throw "Installazione fallita: la TV è accesa, in modalità sviluppatore e con l'IP del PC giusto?" }
    & $tizen run -p "TuboKids01.Tubo" -s $serial
    Write-Output "Tuboti installata e avviata sulla TV $TvIp"
}
