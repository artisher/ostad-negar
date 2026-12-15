# Copies the server's nightly OstadNegar database backups to this computer,
# so a copy lives outside the server too. Only new files are downloaded.
#
# Run by hand:      powershell -ExecutionPolicy Bypass -File deploy\pull-backups.ps1
# Run every day:    powershell -ExecutionPolicy Bypass -File deploy\pull-backups.ps1 -Install
#   (adds a Windows scheduled task; it also runs later if the computer was off)
#
# The files hold every teacher's data: keep the folder private.

param(
    [switch]$Install,
    [string]$Server = "iran",
    [string]$Target = (Join-Path $env:USERPROFILE "Documents\OstadNegar-backups"),
    # Copies on this computer older than this are removed (the newest 7 always stay)
    [int]$KeepDays = 90
)

$ErrorActionPreference = "Stop"

if ($Install) {
    $script = $MyInvocation.MyCommand.Path
    $action = New-ScheduledTaskAction -Execute "powershell.exe" `
        -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
    $trigger = New-ScheduledTaskTrigger -Daily -At "10:00"
    $settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -RunOnlyIfNetworkAvailable `
        -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
    Register-ScheduledTask -TaskName "OstadNegar backups" -Action $action -Trigger $trigger `
        -Settings $settings -Description "Copies OstadNegar database backups from the server" -Force | Out-Null
    Write-Output "Scheduled task 'OstadNegar backups' added (every day at 10:00)."
    exit 0
}

New-Item -ItemType Directory -Force -Path $Target | Out-Null
$log = Join-Path $Target "pull.log"

try {
    $remote = ssh -o BatchMode=yes -o ConnectTimeout=20 $Server "ls -1 /opt/ostadnegar/shared/backups"
    if ($LASTEXITCODE -ne 0) { throw "could not reach $Server" }

    $new = @($remote | Where-Object { $_ -match '^ostadnegar-.*\.db\.gz$' -and -not (Test-Path (Join-Path $Target $_)) })
    foreach ($name in $new) {
        scp -q -o BatchMode=yes "${Server}:/opt/ostadnegar/shared/backups/$name" (Join-Path $Target $name)
        if ($LASTEXITCODE -ne 0) { throw "could not copy $name" }
    }

    $old = Get-ChildItem $Target -Filter "ostadnegar-*.db.gz" | Sort-Object LastWriteTime -Descending |
        Select-Object -Skip 7 | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) }
    $old | Remove-Item

    "$(Get-Date -Format s) ok: $($new.Count) new, $(@($old).Count) old removed" | Add-Content $log
    Write-Output "Backups in $Target ($($new.Count) new)"
} catch {
    "$(Get-Date -Format s) FAILED: $_" | Add-Content $log
    throw
}
