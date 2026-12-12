# TuboTV - strumenti per costruire l'app Android TV / Google TV, portatili in %LOCALAPPDATA%\tubo-tools:
#   Java 17 (Eclipse Temurin), Android SDK command-line tools, piattaforma, build-tools, adb.
#   Con -Emulator anche l'emulatore e un'immagine Google TV per le prove.
# ESEGUENDOLO ACCETTI la "Android Software Development Kit License Agreement" di Google.
# Uso:    powershell -ExecutionPolicy Bypass -File tools\install-android.ps1 [-Emulator]
# Rimuovi: powershell -ExecutionPolicy Bypass -File tools\install-android.ps1 -Uninstall
param([switch]$Emulator, [switch]$Uninstall)
# "Continue": gli avvisi che sdkmanager scrive su stderr in PowerShell 5.1 sarebbero fatali con "Stop".
$ErrorActionPreference = "Continue"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$tt = Join-Path $env:LOCALAPPDATA "tubo-tools"
$jdk = Join-Path $tt "jdk17"
$sdk = Join-Path $tt "android-sdk"
$avdHome = Join-Path $tt "android-avd"

if ($Uninstall) {
    foreach ($d in @($jdk, $sdk, $avdHome, (Join-Path $env:USERPROFILE ".android"))) {
        if (Test-Path $d) { Write-Output "Rimuovo $d"; Remove-Item -Recurse -Force $d }
    }
    Write-Output "Strumenti Android rimossi."
    return
}
New-Item -ItemType Directory -Force $tt | Out-Null

# --- Java 17 --- #
if (-not (Test-Path "$jdk\bin\java.exe")) {
    $meta = Invoke-RestMethod "https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse"
    $pkg = $meta[0].binary.package
    $zip = Join-Path $tt $pkg.name
    Write-Output "Scarico $($pkg.name)..."
    Invoke-WebRequest $pkg.link -OutFile $zip -UseBasicParsing
    if ((Get-FileHash $zip -Algorithm SHA256).Hash.ToLower() -ne $pkg.checksum) { Remove-Item $zip; throw "Impronta SHA-256 di Java diversa: file scartato." }
    Write-Output "Impronta SHA-256 verificata."
    $tmp = Join-Path $tt "jdk-tmp"
    Expand-Archive $zip -DestinationPath $tmp -Force
    Move-Item (Get-ChildItem $tmp -Directory | Select-Object -First 1).FullName $jdk
    Remove-Item $tmp -Recurse -Force; Remove-Item $zip
}
$env:JAVA_HOME = $jdk
$env:PATH = "$jdk\bin;$env:PATH"

# --- Android SDK command-line tools --- #
$sdkm = Join-Path $sdk "cmdline-tools\latest\bin\sdkmanager.bat"
if (-not (Test-Path $sdkm)) {
    # Indirizzo dal catalogo ufficiale di Google, con la sua impronta SHA-1.
    $repo = [xml](Invoke-WebRequest "https://dl.google.com/android/repository/repository2-3.xml" -UseBasicParsing).Content
    $pkgs = $repo.SelectNodes("//remotePackage[starts-with(@path,'cmdline-tools;') and not(contains(@path,'alpha')) and not(contains(@path,'beta'))]")
    $best = $pkgs | Sort-Object { [double]($_.path -replace 'cmdline-tools;','' -replace '[^\d.]','') } | Select-Object -Last 1
    $arch = $best.archives.archive | Where-Object { $_.'host-os' -eq 'windows' } | Select-Object -First 1
    $url = "https://dl.google.com/android/repository/" + $arch.complete.url
    $zip = Join-Path $tt "cmdline-tools.zip"
    Write-Output "Scarico Android command-line tools ($($best.path))..."
    Invoke-WebRequest $url -OutFile $zip -UseBasicParsing
    if ((Get-FileHash $zip -Algorithm SHA1).Hash.ToLower() -ne $arch.complete.checksum.'#text'.ToLower() -and
        (Get-FileHash $zip -Algorithm SHA1).Hash.ToLower() -ne [string]$arch.complete.checksum) { Remove-Item $zip; throw "Impronta dei command-line tools diversa: file scartato." }
    Write-Output "Impronta verificata."
    $tmp = Join-Path $tt "clt-tmp"
    Expand-Archive $zip -DestinationPath $tmp -Force
    New-Item -ItemType Directory -Force (Join-Path $sdk "cmdline-tools") | Out-Null
    Move-Item (Join-Path $tmp "cmdline-tools") (Join-Path $sdk "cmdline-tools\latest")
    Remove-Item $tmp -Recurse -Force; Remove-Item $zip
}
$env:ANDROID_HOME = $sdk
$env:ANDROID_SDK_ROOT = $sdk

# --- Licenza (accettata eseguendo questo script) e pacchetti --- #
Write-Output "Accetto le licenze Android SDK..."
$yes = ("y`n" * 30)
$yes | & $sdkm --sdk_root=$sdk --licenses | Out-Null
# Dal 2026 sdkmanager (ora "Android CLI") scrive i pacchetti con "/" invece di ";": usiamo il formato che elenca.
$list = (& $sdkm --sdk_root=$sdk --list 2>&1 | Out-String) -split "`n"
$sep = if ($list | Select-String -SimpleMatch "system-images/") { "/" } else { ";" }
$packages = @("platform-tools", "platforms${sep}android-34", "build-tools${sep}34.0.0")
if ($Emulator) {
    function Find-Image([string]$flavor) {
        $rx = '^\s*(system-images[;/]android-(\d+)[;/]' + $flavor + '[;/]x86(?:_64)?)\s'
        $list | Select-String -Pattern $rx | ForEach-Object { $_.Matches[0] } |
            Sort-Object { [int]$_.Groups[2].Value } | Select-Object -Last 1 | ForEach-Object { $_.Groups[1].Value }
    }
    $img = Find-Image "google-tv"
    if (-not $img) { $img = Find-Image "android-tv" }
    if (-not $img) { throw "Nessuna immagine Google TV / Android TV trovata nel catalogo." }
    Write-Output "Immagine emulatore: $img"
    $packages += @("emulator", $img)
}
Write-Output "Installo: $($packages -join ', ') (qualche minuto)..."
$yes | & $sdkm --sdk_root=$sdk @packages | Select-String -Pattern "Installing|done|Error|error" | ForEach-Object { $_.Line }
if ($LASTEXITCODE -ne 0) { throw "sdkmanager terminato con codice $LASTEXITCODE" }

if ($Emulator) {
    New-Item -ItemType Directory -Force $avdHome | Out-Null
    $env:ANDROID_AVD_HOME = $avdHome
    $avdm = Join-Path $sdk "cmdline-tools\latest\bin\avdmanager.bat"
    if (-not (Test-Path (Join-Path $avdHome "titubo-tv.avd"))) {
        $imgId = $img -replace '/', ';'   # avdmanager vuole il formato con ";"
        "no" | & $avdm create avd -n titubo-tv -k $imgId -d tv_1080p --force | Out-Null
        Write-Output "Emulatore 'titubo-tv' creato."
    }
}
& "$sdk\platform-tools\adb.exe" version | Select-Object -First 1
Write-Output "Pronto: Java 17 e Android SDK in $tt"
