param(
    [string]$Model = 'D:\DATA25\models\whisper-small',
    [switch]$TanpaPrompt
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$envFile = Join-Path $root 'Backend\.env'
$pidFile = Join-Path $env:TEMP 'sowara-dev-pids.json'
$python = Join-Path $root 'ML - Service\.venv\Scripts\python.exe'
$batasDetik = 120

function Stop-Dengan([string]$pesan) {
    Write-Host $pesan -ForegroundColor Red
    exit 1
}

function Quote-Ps([string]$nilai) {
    return "'" + ($nilai -replace "'", "''") + "'"
}

function Start-Jendela([string]$judul, [string]$folder, [string]$perintah) {
    $isi = "`$Host.UI.RawUI.WindowTitle = " + (Quote-Ps $judul) + "; Set-Location -LiteralPath " + (Quote-Ps $folder) + "; " + $perintah
    return Start-Process -FilePath 'powershell.exe' -ArgumentList '-NoExit', '-NoProfile', '-Command', $isi -PassThru
}

if (-not (Test-Path -LiteralPath $envFile)) {
    Stop-Dengan 'Backend\.env tidak ditemukan. Salin Backend\.env.example menjadi Backend\.env lalu isi STT_API_KEY. Tidak ada service yang dijalankan.'
}

$baris = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^\s*STT_API_KEY\s*=' } | Select-Object -Last 1
$kunci = ''
if ($baris) {
    $nilai = ($baris -replace '^\s*STT_API_KEY\s*=', '').Trim()
    if ($nilai -match '^"(.*)"') { $kunci = $Matches[1] }
    elseif ($nilai -match "^'(.*)'") { $kunci = $Matches[1] }
    else { $kunci = ($nilai -replace '\s+#.*$', '').Trim() }
}
if ([string]::IsNullOrWhiteSpace($kunci)) {
    Stop-Dengan 'STT_API_KEY di Backend\.env kosong atau tidak ada. Isi nilainya dulu. Tidak ada service yang dijalankan.'
}

if (-not (Test-Path -LiteralPath $python)) {
    Stop-Dengan "Python virtualenv tidak ditemukan: $python. Tidak ada service yang dijalankan."
}
$modelLokal = Test-Path -LiteralPath $Model -PathType Container

$terpakai = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue |
    Where-Object { $_.LocalPort -in 8001, 8000, 5173 } |
    Select-Object -ExpandProperty LocalPort -Unique)
if ($terpakai.Count -gt 0) {
    Stop-Dengan ('Port ini sudah dipakai proses lain: ' + ($terpakai -join ', ') + '. Hentikan prosesnya dulu (misalnya .\dev-stop.ps1). Tidak ada service yang dijalankan.')
}

if ($modelLokal) {
    $perintahStt = '$env:STT_BASE_MODEL = ' + (Quote-Ps $Model) + '; $env:HF_HUB_OFFLINE = ''1''; '
}
else {
    Write-Host "Folder model lokal tidak ada ($Model). STT memakai openai/whisper-small dari Hugging Face." -ForegroundColor Yellow
    $perintahStt = 'Remove-Item Env:STT_BASE_MODEL, Env:HF_HUB_OFFLINE -ErrorAction SilentlyContinue; '
}
$perintahStt += '$env:STT_PORT = ''8001''; $env:PYTHONUTF8 = ''1''; & ''.\.venv\Scripts\python.exe'' -m service.app'

$promptDiset = $false
if ($TanpaPrompt) {
    Remove-Item Env:STT_PROMPT -ErrorAction SilentlyContinue
}
elseif ([string]::IsNullOrWhiteSpace($env:STT_PROMPT)) {
    $env:STT_PROMPT = 'gula seperempat kilo, beras seprapat kilo, telur setengah kilo'
    $promptDiset = $true
}

$env:STT_API_KEY = $kunci
try {
    $stt = Start-Jendela 'Sowara - STT (8001)' (Join-Path $root 'ML - Service') $perintahStt
}
finally {
    Remove-Item Env:STT_API_KEY -ErrorAction SilentlyContinue
    if ($promptDiset) { Remove-Item Env:STT_PROMPT -ErrorAction SilentlyContinue }
    $kunci = $null
}

$backend = Start-Jendela 'Sowara - Backend (8000)' (Join-Path $root 'Backend') 'npm.cmd run build; if ($LASTEXITCODE -eq 0) { npm.cmd start }'
$frontend = Start-Jendela 'Sowara - Frontend (5173)' (Join-Path $root 'Frontend') 'npm.cmd run dev'

$catatan = @(
    [pscustomobject]@{ nama = 'STT'; pid = $stt.Id; mulai = $stt.StartTime.ToUniversalTime().Ticks },
    [pscustomobject]@{ nama = 'Backend'; pid = $backend.Id; mulai = $backend.StartTime.ToUniversalTime().Ticks },
    [pscustomobject]@{ nama = 'Frontend'; pid = $frontend.Id; mulai = $frontend.StartTime.ToUniversalTime().Ticks }
)
ConvertTo-Json -InputObject $catatan | Set-Content -LiteralPath $pidFile -Encoding UTF8

Write-Host 'Tiga jendela dibuka (STT, Backend, Frontend). Menunggu semua service sehat...'

$daftar = @(
    [pscustomobject]@{ Nama = 'STT      '; Url = 'http://localhost:8001/health' },
    [pscustomobject]@{ Nama = 'Backend  '; Url = 'http://localhost:8000/api/health' },
    [pscustomobject]@{ Nama = 'Frontend '; Url = 'http://localhost:5173/api/health' }
)
$siap = @{}
$jam = [System.Diagnostics.Stopwatch]::StartNew()
while ($jam.Elapsed.TotalSeconds -lt $batasDetik -and $siap.Count -lt $daftar.Count) {
    foreach ($item in $daftar) {
        if ($siap.ContainsKey($item.Url)) { continue }
        try {
            $balasan = Invoke-WebRequest -Uri $item.Url -UseBasicParsing -TimeoutSec 3
            if ($balasan.StatusCode -eq 200) {
                $siap[$item.Url] = [math]::Round($jam.Elapsed.TotalSeconds, 1)
                Write-Host ('[SIAP]  {0} {1}  setelah {2} detik' -f $item.Nama, $item.Url, $siap[$item.Url]) -ForegroundColor Green
            }
        }
        catch {
        }
    }
    Start-Sleep -Milliseconds 500
}

$gagal = @($daftar | Where-Object { -not $siap.ContainsKey($_.Url) })
if ($gagal.Count -gt 0) {
    foreach ($item in $gagal) {
        Write-Host ('[GAGAL] {0} {1}  tidak menjawab 200 dalam {2} detik. Lihat jendela service itu untuk pesan error.' -f $item.Nama, $item.Url, $batasDetik) -ForegroundColor Red
    }
    Write-Host 'Sebagian service belum sehat. Jendela dibiarkan terbuka; hentikan dengan .\dev-stop.ps1.' -ForegroundColor Yellow
    exit 1
}

Write-Host ''
Write-Host 'Semua service sehat. Buka http://localhost:5173' -ForegroundColor Green
Write-Host 'Hentikan semuanya dengan .\dev-stop.ps1'
