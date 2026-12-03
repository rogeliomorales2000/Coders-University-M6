$ok = $false
for ($i = 0; $i -lt 40; $i++) {
    $out = docker ps 2>&1
    if ($LASTEXITCODE -eq 0) { $ok = $true; Write-Output "Docker pronto na tentativa $i"; break }
    Start-Sleep -Seconds 2
}
if (-not $ok) { Write-Output 'Docker ainda NAO pronto apos 80s' }
