# TuboTV - installa Git (MinGit) e GitHub CLI (gh) portatili in %LOCALAPPDATA%\tubo-tools,
# senza toccare il sistema. Scarica le ultime versioni ufficiali dalle release GitHub.
# Uso: powershell -ExecutionPolicy Bypass -File tools\install-git.ps1
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$dir = Join-Path $env:LOCALAPPDATA "tubo-tools"
New-Item -ItemType Directory -Force $dir | Out-Null

function Get-Asset([string]$repo, [string]$pattern) {
    $rel = Invoke-RestMethod "https://api.github.com/repos/$repo/releases/latest" -Headers @{ "User-Agent" = "titubo-setup" }
    $a = $rel.assets | Where-Object { $_.name -match $pattern } | Select-Object -First 1
    if (-not $a) { throw "Nessun file '$pattern' nell'ultima release di $repo" }
    return $a
}

function Install-Zip([string]$repo, [string]$pattern, [string]$target) {
    if (Test-Path $target) { Write-Output "Già presente: $target"; return }
    $a = Get-Asset $repo $pattern
    $zip = Join-Path $dir $a.name
    Write-Output "Scarico $($a.name)..."
    Invoke-WebRequest $a.browser_download_url -OutFile $zip -UseBasicParsing
    # GitHub pubblica l'impronta SHA-256 di ogni file: la controlliamo quando c'è.
    if ($a.digest -and $a.digest -like "sha256:*") {
        $actual = (Get-FileHash $zip -Algorithm SHA256).Hash.ToLower()
        if ("sha256:$actual" -ne $a.digest) { Remove-Item $zip; throw "Impronta SHA-256 diversa per $($a.name): file scartato." }
        Write-Output "Impronta SHA-256 verificata."
    }
    Expand-Archive $zip -DestinationPath $target -Force
    Remove-Item $zip
}

Install-Zip "git-for-windows/git" '^MinGit-[\d.]+-64-bit\.zip$' (Join-Path $dir "git")
Install-Zip "cli/cli" '^gh_[\d.]+_windows_amd64\.zip$' (Join-Path $dir "gh")

& (Join-Path $dir "git\cmd\git.exe") --version
& (Join-Path $dir "gh\bin\gh.exe") --version
Write-Output "Pronti. Accesso a GitHub: tools\gh.cmd auth login --web --git-protocol https"
