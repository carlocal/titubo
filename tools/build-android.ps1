# Tuboti - costruisce l'app per Android TV / Google TV (android\build\tubotv-androidtv-<versione>.apk).
# Senza Gradle: usa direttamente gli strumenti dell'Android SDK (aapt2, javac, d8, zipalign, apksigner).
# Prima: powershell -ExecutionPolicy Bypass -File tools\install-android.ps1
# Uso:   powershell -ExecutionPolicy Bypass -File tools\build-android.ps1 [-AppUrl https://utente.github.io/titubo/]
#
# La firma: alla prima esecuzione crea android\signing\titubo.jks con una password casuale
# (android\signing\signing.properties). Tienili da parte: servono per pubblicare aggiornamenti
# installabili sopra la versione precedente. Sono esclusi da git.
# -AllowHttp: solo per le prove (es. -AppUrl http://10.0.2.2:8090/ dall'emulatore verso il PC).
param([string]$AppUrl = "", [string]$Repo = "", [switch]$AllowHttp)
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$tt = Join-Path $env:LOCALAPPDATA "tubo-tools"
$jdk = Join-Path $tt "jdk17"
$sdk = Join-Path $tt "android-sdk"
$bt = Join-Path $sdk "build-tools\34.0.0"
$androidJar = Join-Path $sdk "platforms\android-34\android.jar"
foreach ($p in @("$jdk\bin\javac.exe", "$bt\aapt2.exe", $androidJar)) { if (-not (Test-Path $p)) { throw "Manca $p : esegui prima tools\install-android.ps1" } }
$env:JAVA_HOME = $jdk
$env:PATH = "$jdk\bin;$env:PATH"
$src = Join-Path $root "android"
$build = Join-Path $src "build"
$utf8 = New-Object Text.UTF8Encoding $false

function Run([string]$exe, [string[]]$argv) {
    & $exe @argv
    if ($LASTEXITCODE -ne 0) { throw "$([IO.Path]::GetFileName($exe)) non riuscito (codice $LASTEXITCODE)" }
}

# --- Indirizzo dell'app e repository (dal remote GitHub) --- #
if (-not $AppUrl -or -not $Repo) {
    $git = Join-Path $tt "git\cmd\git.exe"
    if (-not (Test-Path $git)) { $git = "git" }
    $remote = & $git -C $root remote get-url origin 2>$null
    if ($remote -match "github\.com[:/]([^/]+)/([^/.]+)") {
        if (-not $Repo) { $Repo = "$($Matches[1])/$($Matches[2])" }
        if (-not $AppUrl) { $AppUrl = "https://$($Matches[1].ToLower()).github.io/$($Matches[2])/" }
    } else { throw "Indica -AppUrl e -Repo (es. https://utente.github.io/titubo/ e utente/titubo)." }
}
if (-not $AppUrl.EndsWith("/")) { $AppUrl += "/" }

# --- Versione: android\version.txt (es. 1.0.0) -> versionCode 10000 --- #
$version = ([IO.File]::ReadAllText((Join-Path $src "version.txt"))).Trim()
$parts = $version.Split(".") | ForEach-Object { [int]$_ }
$versionCode = $parts[0] * 10000 + $parts[1] * 100 + $parts[2]
Write-Output "Tuboti Android TV $version (codice $versionCode) - apre $AppUrl"

# --- 1. Risorse --- #
if (Test-Path $build) { Remove-Item -Recurse -Force $build }
New-Item -ItemType Directory -Force $build, "$build\gen", "$build\classes", "$build\dex" | Out-Null
Copy-Item -Recurse (Join-Path $src "res") (Join-Path $build "res")
$cfg = Join-Path $build "res\values\config.xml"
$moduleUrl = "https://cdn.jsdelivr.net/gh/$Repo@main/tizenbrew/userScript.js"   # stesso script del modulo TizenBrew
[IO.File]::WriteAllText($cfg, [IO.File]::ReadAllText($cfg).Replace("__APP_URL__", $AppUrl).Replace("__GITHUB_REPO__", $Repo).Replace("__MODULE_URL__", $moduleUrl), $utf8)
$manifest = Join-Path $build "AndroidManifest.xml"
$mtext = [IO.File]::ReadAllText((Join-Path $src "AndroidManifest.xml")).Replace("__VERSION_CODE__", "$versionCode").Replace("__VERSION_NAME__", $version)
if ($AllowHttp) { $mtext = $mtext.Replace('android:usesCleartextTraffic="false"', 'android:usesCleartextTraffic="true"'); Write-Warning "Versione di PROVA con http: non pubblicarla." }
[IO.File]::WriteAllText($manifest, $mtext, $utf8)

Run "$bt\aapt2.exe" @("compile", "--dir", "$build\res", "-o", "$build\res.zip")
Run "$bt\aapt2.exe" @("link", "-o", "$build\base.apk", "-I", $androidJar, "--manifest", $manifest,
    "--java", "$build\gen", "--min-sdk-version", "24", "--target-sdk-version", "34", "$build\res.zip")

# --- 2. Codice Java -> dex --- #
$javaFiles = @(Get-ChildItem -Recurse "$src\src", "$build\gen" -Filter *.java | ForEach-Object { $_.FullName })
Run "$jdk\bin\javac.exe" (@("-source", "1.8", "-target", "1.8", "-nowarn", "-Xlint:-options", "-encoding", "UTF-8",
    "-bootclasspath", $androidJar, "-d", "$build\classes") + $javaFiles)
$classFiles = @(Get-ChildItem -Recurse "$build\classes" -Filter *.class | ForEach-Object { $_.FullName })
Run "$bt\d8.bat" (@("--release", "--min-api", "24", "--lib", $androidJar, "--output", "$build\dex") + $classFiles)

# --- 3. APK: risorse + classes.dex, allineato e firmato --- #
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
Copy-Item "$build\base.apk" "$build\unsigned.apk"
$zip = [IO.Compression.ZipFile]::Open("$build\unsigned.apk", "Update")
[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$build\dex\classes.dex", "classes.dex") | Out-Null
$zip.Dispose()
Run "$bt\zipalign.exe" @("-f", "-p", "4", "$build\unsigned.apk", "$build\aligned.apk")

$signDir = Join-Path $src "signing"
$ks = Join-Path $signDir "titubo.jks"
$props = Join-Path $signDir "signing.properties"
if (-not (Test-Path $ks)) {
    New-Item -ItemType Directory -Force $signDir | Out-Null
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $pass = [Convert]::ToBase64String($bytes) -replace '[+/=]', 'x'
    Run "$jdk\bin\keytool.exe" @("-genkeypair", "-keystore", $ks, "-alias", "titubo", "-keyalg", "RSA", "-keysize", "3072",
        "-validity", "10000", "-storepass", $pass, "-keypass", $pass, "-dname", "CN=Tuboti")
    [IO.File]::WriteAllText($props, "password=$pass`n", $utf8)
    Write-Output "Creata la chiave di firma in $signDir (tienila da parte, non va su GitHub)."
}
if ([IO.File]::ReadAllText($props) -match '(?m)^password=(\S+)') { $pass = $Matches[1] } else { throw "Password mancante in $props" }
$out = Join-Path $build "tubotv-androidtv-$version.apk"
Run "$bt\apksigner.bat" @("sign", "--ks", $ks, "--ks-key-alias", "titubo", "--ks-pass", "pass:$pass", "--key-pass", "pass:$pass",
    "--out", $out, "$build\aligned.apk")
Run "$bt\apksigner.bat" @("verify", $out)
Write-Output "APK pronto: $out"
