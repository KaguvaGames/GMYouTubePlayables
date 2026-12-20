# Builds the demo for HTML5 with Igor, from a copy of the project.   Result: <Out>\site
#   powershell -ExecutionPolicy Bypass -File tools\web\build.ps1 -Out C:\work [-Runtime 2024.14.4.268]
param([Parameter(Mandatory = $true)][string]$Out, [string]$Runtime = "2024.14.4.268", [string]$Config = "Default")
$gml = (Get-ChildItem (Join-Path $PSScriptRoot "..\..\source") -Directory -Filter "*_gml").FullName
$rp = "C:\ProgramData\GameMakerStudio2\Cache\runtimes\runtime-$Runtime"
$user = (Get-ChildItem "$env:APPDATA\GameMakerStudio2" -Directory | Where-Object { $_.Name -match "_\d+$" } | Select-Object -First 1).FullName
foreach ($d in "proj", "cache", "temp", "out", "site") { $p = Join-Path $Out $d; if (Test-Path $p) { Remove-Item -Recurse -Force $p } }
New-Item -ItemType Directory -Force "$Out\proj", "$Out\out" | Out-Null
robocopy $gml "$Out\proj" /E /NFL /NDL /NJH /NJS /NP | Out-Null
$yyp = (Get-ChildItem "$Out\proj" -Filter *.yyp).FullName
Push-Location $Out
& "$rp\bin\igor\windows\x64\Igor.exe" -j=4 "/uf=$user" "/rp=$rp" "/project=$yyp" "/cache=$Out\cache" "/temp=$Out\temp" "/of=$Out\out\game.zip" "/tf=$Out\out\game.zip" /runtime=VM "/config=$Config" -- HTML5 zip *> "$Out\build.log"
Pop-Location
if (-not (Test-Path "$Out\out\game.zip")) { Get-Content "$Out\build.log" | Select-String "error" | Select-Object -First 20; Write-Output "BUILD FAILED"; exit 1 }
Expand-Archive "$Out\out\game.zip" "$Out\site" -Force
Write-Output "built: $Out\site"
