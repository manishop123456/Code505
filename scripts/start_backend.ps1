<#
.SYNOPSIS  Start the Code505 backend on Windows with one command.
.EXAMPLE   powershell -ExecutionPolicy Bypass -File scripts\start_backend.ps1
.EXAMPLE   powershell -ExecutionPolicy Bypass -File scripts\start_backend.ps1 -Port 8001 -AllowDummy
Checks: the backend venv exists, torch is importable, the trained model file exists, the port is free.
Then prints the LAN IP and the URLs to open on a phone, and runs the API (Ctrl+C to stop).
#>
param(
    [int]$Port = 8000,
    [switch]$AllowDummy,   # start even if model/exported/model.torchscript.pt is missing (demo badge shows, predictions are fake)
    [switch]$Reload        # auto-reload on code changes (development only)
)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Backend = Join-Path $Root "backend"
$Py = Join-Path $Backend ".venv\Scripts\python.exe"
$Model = Join-Path $Root "model\exported\model.torchscript.pt"
$EnvFile = Join-Path $Backend ".env"

function Fail($msg) { Write-Host "ERROR: $msg" -ForegroundColor Red; exit 1 }

# 1) venv
if (-not (Test-Path $Py)) {
    Fail ("backend venv not found at $Py.`nCreate it once:`n  cd backend`n  python -m venv .venv --system-site-packages`n  .venv\Scripts\pip install -r requirements.txt`n(torch + torchvision CPU must be installed in that environment or in the system Python.)")
}
Write-Host "venv:  $Py" -ForegroundColor DarkGray

# 2) dependencies
& $Py -c "import fastapi, sqlalchemy, alembic, slowapi, PIL" 2>$null
if ($LASTEXITCODE -ne 0) { Fail "Missing packages. Run: backend\.venv\Scripts\pip install -r backend\requirements.txt" }
& $Py -c "import torch, torchvision" 2>$null
$HaveTorch = ($LASTEXITCODE -eq 0)

# 3) model file
if (-not (Test-Path $Model)) {
    if ($AllowDummy) { Write-Host "WARNING: model file missing, the DUMMY classifier will be used ($Model)" -ForegroundColor Yellow }
    else { Fail "Model file not found: $Model`nThe committed weights should be in the repo (git pull). Use -AllowDummy to start with the fake classifier." }
} elseif (-not $HaveTorch) {
    if ($AllowDummy) { Write-Host "WARNING: torch/torchvision not installed, the DUMMY classifier will be used." -ForegroundColor Yellow }
    else { Fail "Model file found but torch/torchvision are not installed in this venv, so the real model cannot load.`nInstall the CPU build (pip install torch torchvision) or pass -AllowDummy." }
} else {
    $mb = [math]::Round((Get-Item $Model).Length / 1MB, 1)
    Write-Host "model: $Model ($mb MB) OK" -ForegroundColor Green
}

# 3b) .env (API keys, CORS, admin token live here; it is git-ignored and never printed by this script)
if (-not (Test-Path $EnvFile)) {
    Fail "backend\.env not found. Create it once:  copy backend\.env.example backend\.env  (then add GEMINI_API_KEY if you have one; the offline assistant works without it)."
}
$envText = Get-Content $EnvFile -Raw
$hasKey = $envText -match '(?m)^\s*GEMINI_API_KEY\s*=\s*\S'
Write-Host ("env:   backend\.env found; Gemini key " + $(if ($hasKey) { "set (not shown)" } else { "not set -> offline assistant" })) -ForegroundColor DarkGray

# 4) port free?
$busy = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($busy) { Fail "Port $Port is already in use (process id $($busy[0].OwningProcess)). Stop it or use -Port <other>." }

# 5) LAN IP: the adapter that has the default gateway (Wi-Fi / Ethernet), not virtual ones
$ip = $null
try {
    $cfg = Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq "Up" } | Select-Object -First 1
    if ($cfg) { $ip = $cfg.IPv4Address.IPAddress }
} catch { }
if (-not $ip) {
    $ip = (Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } | Select-Object -First 1).IPAddress
}

# 5b) CORS: always allow localhost + THIS laptop's current LAN IP on the frontend port (3000), so a changed Wi-Fi/IP at the venue still works. Never "*".
$feOrigin = if ($ip) { "http://${ip}:3000" } else { $null }
$m = [regex]::Match($envText, '(?m)^\s*CORS_ORIGINS\s*=\s*(\S+)')
$origins = if ($m.Success) { @($m.Groups[1].Value -split ",") } else { @("http://localhost:3000", "http://127.0.0.1:3000") }
if ($feOrigin -and ($origins -notcontains $feOrigin)) { $origins += $feOrigin }
$origins = @($origins | Where-Object { $_ -and $_ -ne "*" })
$env:CORS_ORIGINS = ($origins -join ",")
Write-Host ("cors:  " + $env:CORS_ORIGINS) -ForegroundColor DarkGray

Write-Host ""
Write-Host "================ CODE505 BACKEND ================" -ForegroundColor Cyan
if ($ip) {
    Write-Host " Open on a phone (same Wi-Fi):  http://${ip}:$Port/docs" -ForegroundColor Cyan
    Write-Host " API base URL for the frontend: http://${ip}:$Port      (NEXT_PUBLIC_API_URL)" -ForegroundColor Cyan
} else {
    Write-Host " Could not detect a LAN IP. Are you connected to Wi-Fi? Local only: http://localhost:$Port/docs" -ForegroundColor Yellow
}
Write-Host " On this laptop:                http://localhost:$Port/docs"
Write-Host " Health check:                  http://localhost:$Port/health"
Write-Host " Pre-demo check (new window):   backend\.venv\Scripts\python scripts\demo_check.py"
Write-Host " If the phone cannot connect, allow Python through Windows Firewall (Private networks) when prompted."
Write-Host " Stop with Ctrl+C."
Write-Host "=================================================" -ForegroundColor Cyan
Write-Host ""

# 6) run (migrations are applied automatically on start-up)
Set-Location $Backend
$uv = @("-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "$Port")
if ($Reload) { $uv += "--reload" }
& $Py @uv
