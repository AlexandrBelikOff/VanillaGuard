[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"

$BdsRoot = Split-Path -Parent $PSScriptRoot
$PropertiesPath = Join-Path $BdsRoot "server.properties"

$BehaviorSource = Join-Path $PSScriptRoot "behavior_packs\VanillaGuard_BP"
$ResourceSource = Join-Path $PSScriptRoot "resource_packs\VanillaGuard_RP"
$BehaviorTarget = Join-Path $BdsRoot "behavior_packs\VanillaGuard_BP"
$ResourceTarget = Join-Path $BdsRoot "resource_packs\VanillaGuard_RP"

$BehaviorPack = @{
    pack_id = "c39524fe-ea55-432b-9c33-4af5156cfaa3"
    version = @(1, 0, 0)
}
$ResourcePack = @{
    pack_id = "9c6ea770-0e8b-4056-9060-12a242cf4ee1"
    version = @(1, 0, 0)
}

function Update-PackList {
    param(
        [string]$Path,
        [hashtable]$Pack
    )

    $items = @()
    if (Test-Path -LiteralPath $Path) {
        $raw = Get-Content -LiteralPath $Path -Raw -Encoding UTF8
        if (-not [string]::IsNullOrWhiteSpace($raw)) {
            $parsed = ConvertFrom-Json -InputObject $raw
            if ($null -ne $parsed) {
                $items = @($parsed)
            }
        }
    }

    $items = @($items | Where-Object { $_.pack_id -ne $Pack.pack_id })
    $items += [pscustomobject]$Pack

    $json = ConvertTo-Json -InputObject @($items) -Depth 10
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $json, $utf8NoBom)
}

if (-not (Test-Path -LiteralPath $PropertiesPath)) {
    throw "Не найден server.properties. Папка VanillaGuard должна находиться непосредственно в корне BDS."
}
if (-not (Test-Path -LiteralPath $BehaviorSource)) {
    throw "Не найдены исходные файлы Behavior Pack: $BehaviorSource"
}
if (-not (Test-Path -LiteralPath $ResourceSource)) {
    throw "Не найдены исходные файлы Resource Pack: $ResourceSource"
}

$serverProcesses = Get-CimInstance Win32_Process -Filter "Name = 'bedrock_server.exe'" -ErrorAction SilentlyContinue
foreach ($process in $serverProcesses) {
    if ($process.ExecutablePath -and
        [string]::Equals((Split-Path -Parent $process.ExecutablePath), $BdsRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
        throw "Сначала штатно остановите этот BDS командой stop, затем повторите установку."
    }
}

$levelLine = Get-Content -LiteralPath $PropertiesPath -Encoding UTF8 |
    Where-Object { $_ -match '^\s*level-name\s*=' } |
    Select-Object -First 1

$levelName = "Bedrock level"
if ($levelLine) {
    $levelName = ($levelLine -split "=", 2)[1].Trim()
}
if ([string]::IsNullOrWhiteSpace($levelName)) {
    throw "Параметр level-name в server.properties пуст."
}

$WorldPath = Join-Path (Join-Path $BdsRoot "worlds") $levelName
if (-not (Test-Path -LiteralPath $WorldPath -PathType Container)) {
    throw "Активный мир не найден: $WorldPath. Проверьте level-name и наличие папки мира."
}

$backupRoot = Join-Path $BdsRoot ("VanillaGuard_Backups\" + (Get-Date -Format "yyyyMMdd_HHmmss"))
New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null

foreach ($target in @($BehaviorTarget, $ResourceTarget)) {
    if (Test-Path -LiteralPath $target) {
        $backupName = Split-Path -Leaf $target
        Copy-Item -LiteralPath $target -Destination (Join-Path $backupRoot $backupName) -Recurse -Force
        Remove-Item -LiteralPath $target -Recurse -Force
    }
}

New-Item -ItemType Directory -Path (Split-Path -Parent $BehaviorTarget) -Force | Out-Null
New-Item -ItemType Directory -Path (Split-Path -Parent $ResourceTarget) -Force | Out-Null
Copy-Item -LiteralPath $BehaviorSource -Destination $BehaviorTarget -Recurse -Force
Copy-Item -LiteralPath $ResourceSource -Destination $ResourceTarget -Recurse -Force

$behaviorList = Join-Path $WorldPath "world_behavior_packs.json"
$resourceList = Join-Path $WorldPath "world_resource_packs.json"

foreach ($path in @($behaviorList, $resourceList)) {
    if (Test-Path -LiteralPath $path) {
        Copy-Item -LiteralPath $path -Destination (Join-Path $backupRoot (Split-Path -Leaf $path)) -Force
    }
}

Update-PackList -Path $behaviorList -Pack $BehaviorPack
Update-PackList -Path $resourceList -Pack $ResourcePack

Write-Host ""
Write-Host "VanillaGuard установлен." -ForegroundColor Green
Write-Host "BDS: $BdsRoot"
Write-Host "Мир: $levelName"
Write-Host "BP/RP заменены актуальными файлами."
Write-Host "Другие записи пакетов в мире сохранены."
Write-Host "Резервные копии: $backupRoot"
Write-Host "Теперь можно запустить BDS."
