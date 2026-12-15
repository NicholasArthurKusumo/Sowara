$pidFile = Join-Path $env:TEMP 'sowara-dev-pids.json'

if (-not (Test-Path -LiteralPath $pidFile)) {
    Write-Host 'Tidak ada catatan proses dari dev.ps1. Tidak ada yang dihentikan.'
    exit 0
}

$catatan = Get-Content -Raw -LiteralPath $pidFile | ConvertFrom-Json
$gagal = $false
foreach ($item in @($catatan)) {
    $proses = Get-Process -Id $item.pid -ErrorAction SilentlyContinue
    if (-not $proses) {
        Write-Host ('{0}: sudah berhenti.' -f $item.nama)
        continue
    }
    if ([int64]$item.mulai -ne $proses.StartTime.ToUniversalTime().Ticks) {
        Write-Host ('{0}: PID {1} sekarang milik proses lain, dilewati.' -f $item.nama, $item.pid) -ForegroundColor Yellow
        continue
    }
    & taskkill.exe /PID ([string]$item.pid) /T /F | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-Host ('{0}: gagal dihentikan (PID {1}).' -f $item.nama, $item.pid) -ForegroundColor Red
        $gagal = $true
        continue
    }
    Write-Host ('{0}: dihentikan.' -f $item.nama) -ForegroundColor Green
}

if ($gagal) {
    Write-Host 'Catatan PID dipertahankan supaya bisa dicoba lagi.' -ForegroundColor Yellow
    exit 1
}

Remove-Item -LiteralPath $pidFile -Force
