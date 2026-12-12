# Titubo - avvia l'emulatore Google TV "titubo-tv" (creato da tools\install-android.ps1 -Emulator).
# Uso: powershell -ExecutionPolicy Bypass -File tools\run-emulator.ps1
$tt = Join-Path $env:LOCALAPPDATA "tubo-tools"
$env:JAVA_HOME = Join-Path $tt "jdk17"
$env:ANDROID_HOME = Join-Path $tt "android-sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
$env:ANDROID_AVD_HOME = Join-Path $tt "android-avd"
& (Join-Path $env:ANDROID_HOME "emulator\emulator.exe") -avd titubo-tv -no-snapshot -no-audio -no-boot-anim
