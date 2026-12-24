param($Dir,$Voice)
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime];$null=[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime];$null=[Windows.Media.Core.SpeechCue,Windows.Media.Core,ContentType=WindowsRuntime]
$op=([System.WindowsRuntimeSystemExtensions].GetMethods()|?{$_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'})[0].MakeGenericMethod([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
$s=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer;$s.Voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices|?{$_.DisplayName -like "*$Voice*"}|select -First 1
$s.Options.IncludeWordBoundaryMetadata=$true
New-Item -ItemType Directory -Force "$Dir\voice"|Out-Null;$all=@()
$lines=[IO.File]::ReadAllText("$Dir\lines.json",[Text.Encoding]::UTF8)|ConvertFrom-Json
foreach($l in $lines){
 $k=$op.Invoke($null,@($s.SynthesizeSsmlToStreamAsync($l.ssml)));$k.Wait();$r=$k.Result;$words=@()
 foreach($t in $r.TimedMetadataTracks){foreach($c in $t.Cues){$words+=,@([math]::Round($c.StartTime.TotalSeconds,3),$c.Text)}}
 $st=[System.IO.WindowsRuntimeStreamExtensions]::AsStreamForRead($r.GetInputStreamAt(0));$f=[IO.File]::Create("$Dir\voice\$($l.id).wav");$st.CopyTo($f);$f.Close();$all+=@{id=$l.id;words=$words}
}
[IO.File]::WriteAllText("$Dir\voice\words.json",(ConvertTo-Json $all -Depth 5 -Compress),(New-Object Text.UTF8Encoding $false));"$($all.Count) lines"
