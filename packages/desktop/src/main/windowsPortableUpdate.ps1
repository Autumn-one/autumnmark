param([switch]$Apply)

$ErrorActionPreference = 'Stop'
if ((Split-Path -Leaf $PSScriptRoot) -cnotmatch '^\.autumnmark-update-[A-Za-z0-9]+$') {
  throw 'Invalid portable update directory'
}
$root = Split-Path -Parent $PSScriptRoot
# Electron may have been launched from a subdirectory that will be replaced.
[Environment]::CurrentDirectory = $root
Set-Location -LiteralPath $root
$config = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'update.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$staged = Join-Path $PSScriptRoot 'staged'
$backup = Join-Path $PSScriptRoot 'backup'
$exe = Join-Path $root $config.executable
$asar = Join-Path $root 'resources\app.asar'
$snapshot = Join-Path $PSScriptRoot 'app-snapshot.txt'

function Get-AppSnapshot {
  $archive = Get-Item -LiteralPath $asar
  return "$($archive.Length):$($archive.LastWriteTimeUtc.Ticks)"
}

function Move-Entry($source, $destination, $name) {
  $from = Join-Path $source $name
  $to = Join-Path $destination $name
  foreach ($attempt in 1..5) {
    try {
      if ([IO.Directory]::Exists($from)) {
        [IO.Directory]::Move($from, $to)
      } else {
        [IO.File]::Move($from, $to)
      }
      return
    } catch [IO.IOException], [UnauthorizedAccessException] {
      if ($attempt -eq 5) { throw }
      Start-Sleep -Milliseconds 150
    }
  }
}

function Remove-UpdateDirectory([IO.DirectoryInfo]$directory) {
  # Never traverse a junction or change the attributes of its target.
  if (!($directory.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    foreach ($entry in $directory.GetFileSystemInfos()) {
      if ($entry -is [IO.DirectoryInfo]) {
        Remove-UpdateDirectory $entry
      } else {
        if (!($entry.Attributes -band [IO.FileAttributes]::ReparsePoint) -and $entry.IsReadOnly) {
          $entry.IsReadOnly = $false
        }
        $entry.Delete()
      }
    }
  }
  $directory.Delete()
}

function Expand-VerifiedArchive {
  Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
  # Exit 42 asks the app to fetch a new ZIP. Destination errors keep the cached download.
  try {
    $stream = [IO.File]::Open($config.archive, 'Open', 'Read', 'Read')
  } catch [IO.FileNotFoundException], [IO.DirectoryNotFoundException] {
    exit 42
  }
  try {
    $hash = [Security.Cryptography.SHA256]::Create()
    try {
      $checksum = [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-', '')
    } finally {
      $hash.Dispose()
    }
    if ($checksum -ine $config.checksum) { exit 42 }
    $stream.Position = 0
    $archive = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Read)
    try {
      [IO.Compression.ZipFileExtensions]::ExtractToDirectory($archive, $staged)
    } finally {
      $archive.Dispose()
    }
  } finally {
    $stream.Dispose()
  }
}

function Start-AutumnMark {
  $startInfo = New-Object Diagnostics.ProcessStartInfo
  $startInfo.FileName = $exe
  $startInfo.WorkingDirectory = $root
  $startInfo.Arguments = $config.restartArgs
  $startInfo.UseShellExecute = $false
  [Diagnostics.Process]::Start($startInfo).Dispose()
}

if (!$Apply) {
  Set-Content -LiteralPath $snapshot -Value (Get-AppSnapshot)
  Expand-VerifiedArchive
  $archiveExecutable = Join-Path $staged 'autumnmark-editor.exe'
  if (!(Test-Path -LiteralPath $archiveExecutable -PathType Leaf)) {
    $archiveExecutable = Join-Path $staged 'autumnmark.exe'
  }
  if (!(Test-Path -LiteralPath $archiveExecutable -PathType Leaf) -or
      !(Test-Path -LiteralPath (Join-Path $staged 'resources\app.asar') -PathType Leaf) -or
      (Test-Path -LiteralPath (Join-Path $staged 'resources\nsis-installed'))) {
    throw 'The archive is not a portable AutumnMark package'
  }
  $stagedExecutable = Join-Path $staged $config.executable
  if ($archiveExecutable -ine $stagedExecutable) {
    [IO.File]::Move($archiveExecutable, $stagedExecutable)
  }
  foreach ($entry in Get-ChildItem -LiteralPath $staged -Force) {
    $destination = Join-Path $root $entry.Name
    if ($config.userData.Equals($destination, [StringComparison]::OrdinalIgnoreCase) -or
        $config.userData.StartsWith("$destination\", [StringComparison]::OrdinalIgnoreCase)) {
      throw "The update would replace the user data directory: $destination"
    }
  }
  exit
}

$oldEntries = New-Object 'System.Collections.Generic.List[string]'
$newEntries = New-Object 'System.Collections.Generic.List[string]'
$lock = $null
$appExited = $false
$keepBackup = $false
try {
  $parent = Get-Process -Id $config.parentPid -ErrorAction SilentlyContinue
  if ($parent) {
    try {
      $exited = $parent.WaitForExit(30000)
      if (!$exited) { throw 'AutumnMark did not exit' }
    } finally {
      $parent.Dispose()
    }
  }

  $lockPath = Join-Path $root '.autumnmark-update.lock'
  $lock = [IO.File]::Open($lockPath, 'OpenOrCreate', 'Write', 'None')
  # Electron's helper processes can outlive the main process and share its executable.
  $processName = [Management.Automation.WildcardPattern]::Escape([IO.Path]::GetFileNameWithoutExtension($exe))
  $timer = [Diagnostics.Stopwatch]::StartNew()
  while ($true) {
    $otherCopy = $false
    foreach ($candidate in Get-Process -Name $processName -ErrorAction SilentlyContinue) {
      try {
        if ($candidate.Path -ieq $exe) { $otherCopy = $true }
      } finally {
        # Open process handles can keep the old executable pending deletion after exit.
        $candidate.Dispose()
      }
    }
    if (!$otherCopy) { break }
    if ($timer.ElapsedMilliseconds -ge 8000) { throw 'AutumnMark is still running from this directory' }
    Start-Sleep -Milliseconds 100
  }
  if (Test-Path -LiteralPath (Join-Path $root 'resources\nsis-installed')) {
    throw 'This directory now contains an installed copy of AutumnMark'
  }
  $appExited = $true
  if ((Get-Content -LiteralPath $snapshot) -ne (Get-AppSnapshot)) {
    throw 'AutumnMark changed while this update was being prepared'
  }
  $entries = @(Get-ChildItem -LiteralPath $staged -Force -Name | Where-Object { $_ -ine $config.executable })
  [void][IO.Directory]::CreateDirectory($backup)

  # Keep the launcher unavailable until all of the matching runtime files are in place.
  foreach ($name in (@($config.executable) + $entries)) {
    $existing = Get-Item -LiteralPath (Join-Path $root $name) -Force -ErrorAction SilentlyContinue
    if ($existing) {
      if ($existing.Attributes -band [IO.FileAttributes]::ReparsePoint) {
        throw "The application entry is a link: $($existing.FullName)"
      }
      Move-Entry $root $backup $name
      $oldEntries.Add($name)
    }
  }
  foreach ($name in ($entries + @($config.executable))) {
    Move-Entry $staged $root $name
    $newEntries.Add($name)
  }
  Start-AutumnMark
} catch {
  $message = "$($config.failureMessage)`n`n$($_.Exception.Message)"
  try {
    $newEntries.Reverse()
    foreach ($name in $newEntries) { Move-Entry $root $staged $name }
    $oldEntries.Reverse()
    foreach ($name in $oldEntries) { Move-Entry $backup $root $name }
  } catch {
    $keepBackup = $true
    $message += "`n`n$($_.Exception.Message)`n$backup"
  }
  if ($appExited -and !$keepBackup) {
    try { Start-AutumnMark } catch { $message += "`n`n$($_.Exception.Message)" }
  }
  Add-Type -AssemblyName System.Windows.Forms
  [void][Windows.Forms.MessageBox]::Show($message, $config.title, 'OK', 'Error')
  exit 1
} finally {
  if ($lock) {
    $lock.Dispose()
    Remove-Item -LiteralPath $lockPath -Force -ErrorAction SilentlyContinue
  }
  if (!$keepBackup) {
    # Windows can allow a rename while the old image is still mapped and cannot be deleted.
    $cleanup = [Diagnostics.Stopwatch]::StartNew()
    while ($true) {
      try {
        Remove-UpdateDirectory ([IO.DirectoryInfo]::new($PSScriptRoot))
        break
      } catch {
        if ($cleanup.ElapsedMilliseconds -ge 8000) {
          Write-Warning $_.Exception.Message
          break
        }
        Start-Sleep -Milliseconds 200
      }
    }
  }
}
