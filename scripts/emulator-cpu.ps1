param(
  [ValidateRange(0,100)][int]$Percent = 12,
  [string]$Avd = 'Bulsa_API_36'
)

$ErrorActionPreference = 'Stop'
$targets = @(Get-CimInstance Win32_Process -Filter "Name='qemu-system-x86_64.exe'" |
  Where-Object { $_.CommandLine -match ('\s-avd\s+"?' + [regex]::Escape($Avd) + '"?(\s|$)') })
if ($targets.Count -ne 1) { throw "Expected one running $Avd emulator." }
$emulatorProcess = Get-Process -Id $targets[0].ProcessId

Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class BulsaCpu {
  [StructLayout(LayoutKind.Sequential)] struct Rate { public uint Flags, Value; }
  [DllImport("kernel32.dll", SetLastError=true, CharSet=CharSet.Unicode)]
  static extern IntPtr CreateJobObject(IntPtr attributes, string name);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool IsProcessInJob(IntPtr process, IntPtr job, out bool assigned);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool SetInformationJobObject(IntPtr job, int type, ref Rate rate, int size);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool QueryInformationJobObject(IntPtr job, int type, out Rate rate, int size, IntPtr length);
  [DllImport("kernel32.dll", SetLastError=true)]
  static extern bool DuplicateHandle(IntPtr source, IntPtr handle, IntPtr target, out IntPtr copy, uint access, bool inherit, uint options);
  [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);

  public static void Limit(System.Diagnostics.Process process, uint percent) {
    IntPtr job = CreateJobObject(IntPtr.Zero, "BulsaCpu-" + process.Id);
    if (job == IntPtr.Zero) throw new System.ComponentModel.Win32Exception();
    try {
      bool assigned;
      if (!IsProcessInJob(process.Handle, job, out assigned))
        throw new System.ComponentModel.Win32Exception();
      Rate actual;
      if (!QueryInformationJobObject(job, 15, out actual, Marshal.SizeOf(typeof(Rate)), IntPtr.Zero))
        throw new System.ComponentModel.Win32Exception();
      // Windows refuses to remove a limit that is not there.
      if (percent == 0 && actual.Flags == 0) return;
      // Windows drops the name when the last handle closes, and a second job would multiply the caps.
      // Give the emulator its own handle (2 = same access), so the name lasts until it exits.
      IntPtr copy;
      if (!assigned && !DuplicateHandle(GetCurrentProcess(), job, process.Handle, out copy, 0, false, 2))
        throw new System.ComponentModel.Win32Exception();
      // JobObjectCpuRateControlInformation uses hundredths of total host CPU.
      Rate rate = new Rate { Flags = percent == 0 ? 0u : 5u, Value = percent * 100 };
      if ((!assigned && !AssignProcessToJobObject(job, process.Handle)) ||
          !SetInformationJobObject(job, 15, ref rate, Marshal.SizeOf(rate)) ||
          !QueryInformationJobObject(job, 15, out actual, Marshal.SizeOf(rate), IntPtr.Zero))
        throw new System.ComponentModel.Win32Exception();
      if (actual.Flags != rate.Flags || (percent != 0 && actual.Value != rate.Value))
        throw new InvalidOperationException("Windows did not apply the requested CPU limit.");
    } finally { CloseHandle(job); }
  }
}
'@
[BulsaCpu]::Limit($emulatorProcess, $Percent)
if ($Percent) { Write-Host "$Avd CPU limit set to $Percent% of this PC." }
else { Write-Host "$Avd CPU limit off." }
