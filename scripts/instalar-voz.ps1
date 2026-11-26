$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$offlineAnterior = $env:HF_HUB_OFFLINE
Push-Location $repo
try {
    $env:HF_HUB_OFFLINE = '0'
    python -m venv .local/voz-venv
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el entorno Python.' }
    $python = Join-Path $repo '.local/voz-venv/Scripts/python.exe'
    & $python -m pip install -r services/voz/requirements.txt
    if ($LASTEXITCODE -ne 0) { throw 'No se pudieron instalar las dependencias de voz.' }
    & $python -c "from faster_whisper.utils import download_model; download_model('base', output_dir='.local/voz-modelos/base')"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo descargar el modelo. Revisa tu conexión a Internet.' }
    Write-Output 'Voz instalada. Ejecuta scripts/iniciar-voz.ps1 y luego inicia la API.'
} finally { $env:HF_HUB_OFFLINE = $offlineAnterior; Pop-Location }
