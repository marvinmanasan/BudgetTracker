# Opens Bulsa in Expo Go on the Android emulator, using the local code in this folder.
# Run from VS Code's terminal:  npm run emulator
# Steps: start the emulator if needed, wait for it to boot, cap its CPU, start Expo (port 8082),
# then open Bulsa in Expo Go. Expo keeps running in this terminal; press Ctrl+C to stop it.
# Expo Go preview only: this does not build or install an APK.

param(
  [string]$Avd = 'Bulsa_API_36',
  [int]$Port = 8082,
  [ValidateRange(0,100)][int]$CpuPercent = 12
)

# 'Continue', not 'Stop': Windows PowerShell 5.1 turns adb's normal stderr messages
# (such as "device offline" while booting) into fatal errors under 'Stop'.
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$emulator = Join-Path $sdk 'emulator\emulator.exe'
$adb = Join-Path $sdk 'platform-tools\adb.exe'
foreach ($tool in @($emulator, $adb)) {
  if (-not (Test-Path $tool)) { throw "Not found: $tool. Is the Android SDK installed?" }
}

function Test-EmulatorRunning {
  $devices = @((& $adb devices) -match '^emulator-\d+\s+')
  if (!$devices.Count) { return $false }
  if ($devices.Count -ne 1 -or (& $adb -e emu avd name | Select-Object -First 1) -ne $Avd) {
    throw "Open only $Avd for this test."
  }
  return $true
}

# Window helpers. DPI-aware, so sizes are real screen pixels on scaled (e.g. 200%) displays.
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices; using System.Text;
public class BulsaEmuWin {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [StructLayout(LayoutKind.Sequential)] public struct R { public int L, T, Rt, B; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int cx, int cy, uint f);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  delegate bool EP(IntPtr h, IntPtr p);
  [DllImport("user32.dll")] static extern bool EnumWindows(EP cb, IntPtr p);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  public static List<KeyValuePair<IntPtr, string>> Windows(uint pid) {
    var o = new List<KeyValuePair<IntPtr, string>>();
    EnumWindows((h, p) => { uint w; GetWindowThreadProcessId(h, out w);
      if (w == pid && IsWindowVisible(h)) { var t = new StringBuilder(256); GetWindowText(h, t, 256); o.Add(new KeyValuePair<IntPtr, string>(h, t.ToString())); }
      return true; }, IntPtr.Zero);
    return o; }
}
'@
[void][BulsaEmuWin]::SetProcessDPIAware()

# Shrinks the emulator to fit the screen height (keeping its shape), puts it at the right
# edge with room for its side toolbar, centers it vertically and keeps it on top.
function Set-EmulatorPosition([int]$Margin = 16) {
  $main = $null
  $deadline = (Get-Date).AddSeconds(60)
  while (-not $main -and (Get-Date) -lt $deadline) {
    $proc = Get-Process qemu-system-x86_64 -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($proc) {
      $wins = [BulsaEmuWin]::Windows([uint32]$proc.Id)
      $main = ($wins | Where-Object { $_.Value -like 'Android Emulator*' } | Select-Object -First 1).Key
    }
    if (-not $main) { Start-Sleep -Milliseconds 500 }
  }
  if (-not $main) { Write-Warning 'Emulator window not found, so it was not moved.'; return }

  $work = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
  # Restore before measuring: a minimized window reports 160x28 and hides its toolbar.
  [void][BulsaEmuWin]::ShowWindow($main, 9)
  Start-Sleep -Milliseconds 500
  $tool = ([BulsaEmuWin]::Windows([uint32]$proc.Id) | Where-Object { $_.Value -eq 'Emulator' } | Select-Object -First 1).Key
  $r = New-Object BulsaEmuWin+R; [void][BulsaEmuWin]::GetWindowRect($main, [ref]$r)
  $w = $r.Rt - $r.L; $h = $r.B - $r.T
  $toolW = 0
  if ($tool) { $t = New-Object BulsaEmuWin+R; [void][BulsaEmuWin]::GetWindowRect($tool, [ref]$t); $toolW = $t.Rt - $t.L }

  $maxH = $work.Height - 2 * $Margin
  if ($h -gt $maxH) { $w = [int][Math]::Round($w * $maxH / $h); $h = $maxH }
  $x = [Math]::Max($work.Left, $work.Right - $toolW - $w - $Margin)
  $y = $work.Top + [Math]::Floor(($work.Height - $h) / 2)

  # HWND_TOPMOST (-1), SWP_SHOWWINDOW (0x40): move, resize and keep on top.
  [void][BulsaEmuWin]::SetWindowPos($main, [IntPtr](-1), $x, $y, $w, $h, 0x0040)
  if ($tool) { Start-Sleep -Milliseconds 300; [void][BulsaEmuWin]::SetWindowPos($tool, [IntPtr](-1), 0, 0, 0, 0, 0x0043) }

  [void][BulsaEmuWin]::GetWindowRect($main, [ref]$r)
  Write-Host "      Emulator placed at x=$($r.L) y=$($r.T), size $($r.Rt - $r.L)x$($r.B - $r.T) (screen $($work.Width)x$($work.Height))." -ForegroundColor Green
}

# 1. Start the emulator if none is running. Start-Process keeps it open after this script stops.
if (Test-EmulatorRunning) {
  Write-Host '[1/4] Emulator already running.' -ForegroundColor Green
} else {
  Write-Host "[1/4] Starting emulator $Avd..." -ForegroundColor Cyan
  # Hidden: hides only emulator.exe's black console log window; the phone window still shows.
  Start-Process -FilePath $emulator -ArgumentList '-avd', $Avd -WindowStyle Hidden
}

# 2. Wait until Android has finished booting (up to 4 minutes).
Write-Host '[2/4] Waiting for Android to boot...' -ForegroundColor Cyan
$deadline = (Get-Date).AddMinutes(4)
do {
  Start-Sleep -Seconds 3
  $booted = (& $adb -e shell getprop sys.boot_completed 2>$null) -match '1'
} until ($booted -or (Get-Date) -gt $deadline)
if (-not $booted) { throw 'The emulator did not finish booting in 4 minutes.' }
Write-Host '      Booted.' -ForegroundColor Green

# Keep the whole emulator window on screen.
Set-EmulatorPosition
& "$PSScriptRoot\emulator-cpu.ps1" -Percent $CpuPercent -Avd $Avd
if (!$?) { throw 'Could not configure the emulator CPU limit.' }

# Lets the emulator reach Expo on this PC, then opens Bulsa in Expo Go.
$openApp = {
  param($adb, $Port)
  & $adb -e reverse "tcp:$Port" "tcp:$Port" | Out-Null
  # With --no-dev, Expo Go keeps its first bundle and never loads newer code. Remove only that cached file.
  & $adb -e shell 'am force-stop host.exp.exponent; su 0 rm -f /data/data/host.exp.exponent/files/.expo-internal/bundle' | Out-Null
  # A restored Expo Go error activity can swallow the intent. Restart without clearing data.
  & $adb -e shell am start -S -a android.intent.action.VIEW -d "exp://127.0.0.1:$Port" host.exp.exponent | Out-Null
}

$expoRunning = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($expoRunning) {
  # 3-4. Expo is already running (from an earlier run): just open the app.
  Write-Host "[3/4] Expo already running on port $Port." -ForegroundColor Green
  Write-Host '[4/4] Opening Bulsa in Expo Go...' -ForegroundColor Cyan
  & $openApp $adb $Port
  Write-Host '      Done. Press r in the Expo terminal to reload.' -ForegroundColor Green
  return
}

# 4. In the background: wait for Expo to listen, then open Bulsa in Expo Go.
Start-Job -ArgumentList $adb, $Port, $openApp.ToString() -ScriptBlock {
  param($adb, $Port, $openAppText)
  $deadline = (Get-Date).AddMinutes(3)
  while (-not (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) {
    if ((Get-Date) -gt $deadline) { return }
    Start-Sleep -Seconds 2
  }
  Start-Sleep -Seconds 2
  & ([scriptblock]::Create($openAppText)) $adb $Port
} | Out-Null

# 3. Start Expo here, in the foreground, so its logs and keys (r = reload) stay in this terminal.
Write-Host "[3/4] Starting Expo on port $Port (Expo Go)..." -ForegroundColor Cyan
Write-Host '[4/4] Bulsa opens in Expo Go once Expo is ready. The first load takes about a minute.' -ForegroundColor Cyan
$env:EXPO_OFFLINE = '1'
npx.cmd expo start --go --localhost --no-dev --port $Port
