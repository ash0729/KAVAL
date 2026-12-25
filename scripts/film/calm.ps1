# Waits until the computer has room for a test browser: enough free memory and not much paging, twice in a row. Gives up waiting after some minutes.
param([int]$Minutes=3)
$end=(Get-Date).AddMinutes($Minutes);$ok=0
while((Get-Date) -lt $end -and $ok -lt 2){
 $free=(Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1024
 $s=(Get-Counter '\Memory\Pages/sec','\Processor(_Total)\% Processor Time' -SampleInterval 3).CounterSamples
 if($free -gt 1000 -and $s[0].CookedValue -lt 2500 -and $s[1].CookedValue -lt 75){$ok++}else{$ok=0;Start-Sleep 6}
}
"calm=$ok free=$([int]$free) pages=$([int]$s[0].CookedValue) cpu=$([int]$s[1].CookedValue) $(Get-Date -Format HH:mm:ss)"
