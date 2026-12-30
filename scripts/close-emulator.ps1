# Safely closes the Bulsa Android emulator opened by `npm run emulator`.
# Run from VS Code's terminal:  npm run emulator:close
# What to close (default a):
#   a = emulator and Expo (nothing left running)
#   b = emulator only (Expo keeps running, so the next `npm run emulator` reconnects faster)
# Choose with:  npm run emulator:close -- -Choice b
# To be asked instead, run this script directly with -Choice ''.
#
# Safe close: the emulator saves a quick-boot snapshot, the same as clicking its X button.
# App data is kept and the next start is fast. This script never wipes data and never
# force-kills the emulator, because a forced kill can break the saved snapshot.
# See docs/emulator-scripts.md.

param(
  [ValidateSet('', 'a', 'b')]
  [string]$Choice = 'a',
  [string]$Avd = 'Bulsa_API_36',
  [int]$Port = 8082
)

# 'Continue', not 'Stop': Windows PowerShell 5.1 turns adb's normal stderr messages into fatal errors.
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$adb = Join-Path $sdk 'platform-tools\adb.exe'
if (-not (Test-Path $adb)) { throw "Not found: $adb. Is the Android SDK installed?" }

function Invoke-BulsaAdb {
  param([string[]]$Arguments, [int]$TimeoutMs = 10000)
  $start = New-Object System.Diagnostics.ProcessStartInfo
  $start.FileName = $adb
  # All arguments are fixed words or emulator serials matched below.
  $start.Arguments = $Arguments -join ' '
  $start.UseShellExecute = $false
  $start.CreateNoWindow = $true
  $start.RedirectStandardOutput = $true
  $start.RedirectStandardError = $true
  $clock = [System.Diagnostics.Stopwatch]::StartNew()
  $process = [System.Diagnostics.Process]::Start($start)
  try {
    $stdout = $process.StandardOutput.ReadToEndAsync()
    $stderr = $process.StandardError.ReadToEndAsync()
    if (-not $process.WaitForExit($TimeoutMs)) {
      # End only the stuck ADB client. The emulator and ADB server are separate processes.
      try { $process.Kill() } catch [System.InvalidOperationException] {}
      throw "ADB did not respond to '$($start.Arguments)'. Emulator shutdown could not be verified."
    }
    $remaining = [Math]::Max(0, $TimeoutMs - [int]$clock.ElapsedMilliseconds)
    if (-not [System.Threading.Tasks.Task]::WaitAll(@($stdout, $stderr), $remaining)) {
      throw "ADB did not finish returning output for '$($start.Arguments)'."
    }
    $lines = $stdout.Result -split '\r?\n'
    if ($process.ExitCode -ne 0 -or ($lines -match '^\s*KO(?:\s|:|$)')) {
      throw "ADB failed to run '$($start.Arguments)' (exit $($process.ExitCode)). Emulator shutdown could not be verified."
    }
    return $lines
  } finally {
    $process.Dispose()
  }
}

# A stuck ADB server makes every adb command hang. Restart only the ADB server (adb.exe from
# this SDK), never the emulator: the emulator keeps running and reconnects to the new server.
# Done at most once per run, so a broken ADB cannot loop.
$script:adbRestarted = $false
function Restart-BulsaAdbServer {
  $script:adbRestarted = $true
  Write-Host '      ADB is not responding. Restarting the ADB server (the emulator keeps running)...' -ForegroundColor Yellow
  try { Invoke-BulsaAdb -Arguments @('kill-server') -TimeoutMs 5000 | Out-Null } catch {}
  # kill-server can hang too when the server is stuck. Stop only adb.exe processes from this SDK.
  Get-Process -Name adb -ErrorAction SilentlyContinue |
    Where-Object { $_.Path -and [string]::Equals($_.Path, $adb, [StringComparison]::OrdinalIgnoreCase) } |
    Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 1
  Invoke-BulsaAdb -Arguments @('start-server') -TimeoutMs 30000 | Out-Null
  # Give a running emulator time to reconnect: wait while any emulator is still offline.
  $clock = [System.Diagnostics.Stopwatch]::StartNew()
  do {
    Start-Sleep -Seconds 2
    $lines = @(Invoke-BulsaAdb -Arguments @('devices') -TimeoutMs 10000)
  } while (($lines -match '^emulator-\d+\s+offline') -and $clock.ElapsedMilliseconds -lt 30000)
}

function Get-BulsaAdbDevices {
  param([int]$TimeoutMs = 10000)
  try {
    $lines = @(Invoke-BulsaAdb -Arguments @('devices') -TimeoutMs $TimeoutMs)
  } catch {
    if ($script:adbRestarted) { throw }
    Restart-BulsaAdbServer
    $lines = @(Invoke-BulsaAdb -Arguments @('devices') -TimeoutMs $TimeoutMs)
  }
  if ($lines -notcontains 'List of devices attached') {
    throw 'ADB did not return a device list. Emulator shutdown could not be verified.'
  }
  return $lines
}

function Test-BulsaExpoProcess {
  param($Process)
  if (-not $Process -or $Process.Name -ne 'node.exe') { return $false }
  $match = [regex]::Match([string]$Process.CommandLine, '^\s*(?:"[^"]+"|\S+)\s+(?:"(?<cli>[^"]+)"|(?<cli>\S+))\s+start(?:\s|$)')
  if (-not $match.Success -or $match.Groups['cli'].Value -notmatch '^(?:[A-Za-z]:[\\/]|\\\\)') { return $false }
  try {
    $actual = [IO.Path]::GetFullPath($match.Groups['cli'].Value)
    $expected = [IO.Path]::GetFullPath((Join-Path $root 'node_modules\expo\bin\cli'))
    return [string]::Equals($actual, $expected, [StringComparison]::OrdinalIgnoreCase)
  } catch {
    return $false
  }
}

# 1. Ask what to close.
if (-not $Choice) {
  Write-Host 'What should be closed?' -ForegroundColor Cyan
  Write-Host '  a = emulator and Expo (nothing left running)'
  Write-Host '  b = emulator only (Expo keeps running)'
  do { $Choice = (Read-Host 'Type a or b').Trim().ToLower() } until ($Choice -in @('a', 'b'))
}

# 2. Find the running emulators and their AVD names.
$running = @()
foreach ($line in (Get-BulsaAdbDevices)) {
  if ($line -match '^(emulator-\d+)\s+device') {
    $s = $Matches[1]
    $name = (Invoke-BulsaAdb -Arguments @('-s', $s, 'emu', 'avd', 'name') | Where-Object { $_.Trim() } | Select-Object -First 1)
    $running += [pscustomobject]@{ Serial = $s; Name = if ($name) { $name.Trim() } else { '?' } }
  }
}

# Close $Avd. If it is not running but another emulator is (for example a QA copy),
# name it and ask before closing it. Never closes another emulator without a yes.
$serial = ($running | Where-Object Name -eq $Avd | Select-Object -First 1).Serial
if (-not $serial -and $running.Count -gt 0) {
  $other = $running[0]
  Write-Host "$Avd is not running, but $($other.Name) ($($other.Serial)) is." -ForegroundColor Yellow
  if ((Read-Host "Close $($other.Name) too? Type y or n").Trim().ToLower() -eq 'y') {
    $serial = $other.Serial; $Avd = $other.Name
  }
}

if (-not $serial) {
  Write-Host '[1/2] No emulator closed.' -ForegroundColor Green
} else {
  # `emu kill` asks the emulator to quit normally. It saves the quick-boot snapshot first.
  Write-Host "[1/2] Requesting a normal close for $Avd ($serial)..." -ForegroundColor Cyan
  Invoke-BulsaAdb -Arguments @('-s', $serial, 'emu', 'kill') | Out-Null

  # Check successful ADB listings for up to two minutes, including time spent polling.
  $clock = [System.Diagnostics.Stopwatch]::StartNew()
  $serialPattern = '^' + [regex]::Escape($serial) + '\s'
  while ($true) {
    $remaining = 120000 - [int]$clock.ElapsedMilliseconds
    if ($remaining -le 0) {
      throw "$Avd is still listed after 2 minutes. It was not forced closed."
    }
    $stillListed = (Get-BulsaAdbDevices -TimeoutMs ([Math]::Min(10000, $remaining))) -match $serialPattern
    if (-not $stillListed) { break }
    Start-Sleep -Milliseconds ([Math]::Max(0, [Math]::Min(2000, 120000 - [int]$clock.ElapsedMilliseconds)))
  }

  Write-Host '      Emulator disconnected after a normal close request.' -ForegroundColor Green
}

# 3. Stop Expo, only if asked and only if it is this folder's Expo.
if ($Choice -eq 'b') {
  Write-Host "[2/2] Expo left running on port $Port." -ForegroundColor Green
  return
}

$owners = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty OwningProcess -Unique)
if (-not $owners.Count) {
  Write-Host "[2/2] Expo is not running on port $Port." -ForegroundColor Green
  return
}

$proc = if ($owners.Count -eq 1) { Get-CimInstance Win32_Process -Filter "ProcessId=$($owners[0])" }
if (-not (Test-BulsaExpoProcess $proc)) {
  Write-Warning "Could not identify a single Expo server for this folder on port $Port. No process was stopped."
  return
}

Write-Host "[2/2] Stopping Expo on port $Port..." -ForegroundColor Cyan
# /T also stops Expo's child processes (Metro). The terminal that ran `npm run emulator` returns to its prompt.
& taskkill.exe /PID $proc.ProcessId /T /F | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Windows could not stop Expo on port $Port." }
Start-Sleep -Seconds 1
if (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue) {
  Write-Warning "Expo is still running on port $Port. Press Ctrl+C in its terminal."
} else {
  Write-Host '      Expo stopped.' -ForegroundColor Green
}
