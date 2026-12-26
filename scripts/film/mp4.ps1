param([string]$In,[string]$Out,[int]$Mbps=8)
$In=(Resolve-Path $In).Path;$Out=$Out.Replace('/','\') # Windows wants its own slashes here
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Storage.StorageFile,Windows.Storage,ContentType=WindowsRuntime];$null=[Windows.Media.Transcoding.MediaTranscoder,Windows.Media.Transcoding,ContentType=WindowsRuntime];$null=[Windows.Media.MediaProperties.MediaEncodingProfile,Windows.Media.MediaProperties,ContentType=WindowsRuntime]
$m=[System.WindowsRuntimeSystemExtensions].GetMethods()
$op=($m|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0]
$ap=($m|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncActionWithProgress`1'})[0]
function Wait-Op($t,$type){$k=$op.MakeGenericMethod($type).Invoke($null,@($t));$k.Wait();$k.Result}
$src=Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($In)) ([Windows.Storage.StorageFile])
$dir=Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync((Split-Path $Out))) ([Windows.Storage.StorageFolder])
$dst=Wait-Op ($dir.CreateFileAsync((Split-Path $Out -Leaf),[Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
$p=[Windows.Media.MediaProperties.MediaEncodingProfile]::CreateMp4([Windows.Media.MediaProperties.VideoEncodingQuality]::HD1080p)
$p.Video.Bitrate=$Mbps*1000000;$p.Video.FrameRate.Numerator=30;$p.Video.FrameRate.Denominator=1;$p.Video.Width=1920;$p.Video.Height=1080;$p.Audio.Bitrate=192000
$t=New-Object Windows.Media.Transcoding.MediaTranscoder
$r=Wait-Op ($t.PrepareFileTranscodeAsync($src,$dst,$p)) ([Windows.Media.Transcoding.PrepareTranscodeResult])
if(-not $r.CanTranscode){"cannot: $($r.FailureReason)";exit 1}
$k=$ap.MakeGenericMethod([double]).Invoke($null,@($r.TranscodeAsync()));$k.Wait();"made $Out, $([math]::Round((Get-Item $Out).Length/1MB,1)) MB"
