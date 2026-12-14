# Tuboti - crea le icone PNG (telefono e TV) da web/common/logo.svg, usando Edge senza finestra.
# Uso: powershell -ExecutionPolicy Bypass -File tools\make-icons.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$svg = Join-Path $root "web\common\logo.svg"
$edge = @("C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
          "C:\Program Files\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw "Microsoft Edge non trovato: serve per disegnare le icone." }

$tmp = Join-Path $env:TEMP ("titubo-icons-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Force $tmp | Out-Null
try {
    $svgUri = ([Uri]$svg).AbsoluteUri
    function New-Icon([int]$size, [string]$out) {
        # Pagina grande quanto l'icona, con il logo a tutta pagina sullo sfondo crema dell'app.
        $html = Join-Path $tmp "icon-$size.html"
        $page = "<!doctype html><html><body style='margin:0;background:#fff6e9;overflow:hidden'>" +
                "<img src='$svgUri' style='display:block;width:${size}px;height:${size}px'></body></html>"
        [IO.File]::WriteAllText($html, $page)
        $png = Join-Path $tmp "icon-$size.png"
        $args = @("--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                  "--user-data-dir=$tmp\profile", "--window-size=$size,$size", "--screenshot=$png", ([Uri]$html).AbsoluteUri)
        $p = Start-Process -FilePath $edge -ArgumentList $args -Wait -PassThru -WindowStyle Hidden
        if (-not (Test-Path $png)) { throw "Edge non ha creato l'icona $size (codice $($p.ExitCode))" }
        Copy-Item $png $out -Force
        Write-Output "Creata $out"
    }
    function New-Shot([int]$w, [int]$h, [string]$body, [string]$name, [string]$out) {
        $html = Join-Path $tmp "$name.html"
        [IO.File]::WriteAllText($html, "<!doctype html><html><body style='margin:0;background:#fff6e9;overflow:hidden'>$body</body></html>")
        $png = Join-Path $tmp "$name.png"
        $args = @("--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                  "--user-data-dir=$tmp\profile", "--window-size=$w,$h", "--screenshot=$png", ([Uri]$html).AbsoluteUri)
        $p = Start-Process -FilePath $edge -ArgumentList $args -Wait -PassThru -WindowStyle Hidden
        if (-not (Test-Path $png)) { throw "Edge non ha creato $name (codice $($p.ExitCode))" }
        New-Item -ItemType Directory -Force (Split-Path $out) | Out-Null
        Copy-Item $png $out -Force
        Write-Output "Creata $out"
    }
    New-Icon 192 (Join-Path $root "web\genitore\icon-192.png")
    New-Icon 512 (Join-Path $root "web\genitore\icon-512.png")
    New-Icon 512 (Join-Path $root "tizen\icon.png")
    # Android TV: icona dell'app e banner 320x180 per la riga delle app.
    New-Shot 192 192 "<img src='$svgUri' style='display:block;width:192px;height:192px'>" "android-icon" `
        (Join-Path $root "android\res\mipmap-xxxhdpi\ic_launcher.png")
    New-Shot 320 180 ("<div style='display:flex;align-items:center;height:180px;padding-left:10px'>" +
        "<img src='$svgUri' style='width:140px;height:140px'>" +
        "<span style='font:700 40px Segoe UI,Arial,sans-serif;color:#2a2440;margin-left:8px'>Tubot&igrave;</span></div>") "android-banner" `
        (Join-Path $root "android\res\drawable-xhdpi\banner.png")
} finally {
    Remove-Item -Recurse -Force $tmp -ErrorAction SilentlyContinue
}
