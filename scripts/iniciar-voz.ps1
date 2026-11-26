$ErrorActionPreference = 'Stop'
$repo = Split-Path $PSScriptRoot -Parent
$python = Join-Path $repo '.local/voz-venv/Scripts/python.exe'
$model = Join-Path $repo '.local/voz-modelos/base/model.bin'
if (!(Test-Path $python) -or !(Test-Path $model)) { throw 'Primero ejecuta scripts/instalar-voz.ps1.' }
try { $salud = Invoke-RestMethod 'http://127.0.0.1:8765/salud' -TimeoutSec 2; if ($salud.disponible) { Write-Output 'El servicio de voz ya está listo.'; return } } catch {}
$env:HF_HUB_OFFLINE='1'
$env:HF_HUB_DISABLE_TELEMETRY='1'
Start-Process -FilePath $python -ArgumentList @('-m','uvicorn','services.voz.app:app','--host','127.0.0.1','--port','8765','--no-access-log') -WorkingDirectory $repo -WindowStyle Hidden -RedirectStandardOutput (Join-Path $repo '.local/voz.log') -RedirectStandardError (Join-Path $repo '.local/voz.err')
Write-Output 'Servicio de voz iniciado en segundo plano. Comprueba http://127.0.0.1:8765/salud cuando termine de cargar el modelo.'
