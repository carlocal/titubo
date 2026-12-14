# Tuboti - prima pubblicazione su GitHub (dopo: tools\gh.cmd auth login).
#  1. firma i commit con l'email anonima di GitHub (non quella personale);
#  2. crea il repository pubblico e carica il codice;
#  3. salva gli identificativi Google nelle impostazioni del repository (non nel codice);
#  4. attiva GitHub Pages e lancia la pubblicazione.
# Uso: powershell -ExecutionPolicy Bypass -File tools\publish-github.ps1 [-Repo tubotv]
param([string]$Repo = "tubotv")
# "Continue": in PowerShell 5.1 i messaggi di errore attesi dei comandi (es. "repository non trovato")
# sarebbero fatali con "Stop". Gli errori veri li controlla Check() con il codice di uscita.
$ErrorActionPreference = "Continue"
$tt = Join-Path $env:LOCALAPPDATA "tubo-tools"
$env:PATH = "$tt\git\cmd;$tt\gh\bin;$env:PATH"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

function Check([string]$what) { if ($LASTEXITCODE -ne 0) { throw "$what non riuscito (codice $LASTEXITCODE)" } }

# 1. Identità dei commit: nome utente GitHub + email anonima <id>+<utente>@users.noreply.github.com
$login = (gh api user --jq .login); Check "Lettura utente GitHub"
$id = (gh api user --jq .id); Check "Lettura id GitHub"
git config user.name $login
git config user.email "$id+$login@users.noreply.github.com"
gh auth setup-git; Check "Collegamento git-GitHub"

# Ultimo controllo: nessuna chiave o client nei file da caricare.
git add -A
# (questo script è escluso: contiene i criteri di ricerca stessi)
$leak = git grep --cached -n -I -E "AIza[0-9A-Za-z_-]{20,}|GOCSPX-|apps\.googleusercontent\.com" -- . ":(exclude)tools/publish-github.ps1"
if ($leak) { $leak; throw "Trovati identificativi o chiavi nei file da caricare: fermo tutto." }
$pending = git status --porcelain
if ($pending) { git commit -q -m "Tuboti: app per bambini con i canali YouTube scelti dai genitori"; Check "Commit" }

# 2. Repository pubblico
gh repo view "$login/$Repo" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
    gh repo create $Repo --public --source . --remote origin --push `
        --description "Tuboti: YouTube per bambini con solo i canali scelti dai genitori (Samsung Tizen, Google TV, telefono)"
    Check "Creazione repository"
} else {
    if (-not (git remote | Select-String -SimpleMatch origin)) { git remote add origin "https://github.com/$login/$Repo.git" }
    git push -u origin main; Check "Push"
}

# 3. Identificativi Google, presi dalla configurazione locale della TV (mai stampati)
$cfg = Get-Content (Join-Path $root "tizen\config.tv.js") -Raw
function Field([string]$name) { if ($cfg -match "$name\s*:\s*`"([^`"]+)`"") { return $Matches[1] } else { throw "Manca $name in tizen\config.tv.js" } }
gh variable set TITUBO_WEB_CLIENT_ID --repo "$login/$Repo" --body (Field "webClientId"); Check "Variabile web"
gh variable set TITUBO_TV_CLIENT_ID --repo "$login/$Repo" --body (Field "tvClientId"); Check "Variabile TV"
gh secret set TITUBO_TV_CLIENT_SECRET --repo "$login/$Repo" --body (Field "tvClientSecret"); Check "Segreto TV"

# 4. GitHub Pages pubblicato dalle Actions
gh api "repos/$login/$Repo/pages" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { gh api -X POST "repos/$login/$Repo/pages" -f build_type=workflow | Out-Null; Check "Attivazione Pages" }
gh workflow run pages.yml --repo "$login/$Repo"; Check "Avvio pubblicazione"
Write-Output ""
Write-Output "Repository: https://github.com/$login/$Repo"
Write-Output "Pagine (tra 1-2 minuti): https://$login.github.io/$Repo/genitore/"
