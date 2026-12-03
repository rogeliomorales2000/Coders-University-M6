$ok = $false
for ($i = 0; $i -lt 30; $i++) {
    try {
        $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/agents' -Method GET -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
        Write-Output "API pronta: HTTP $($r.StatusCode)"
        Write-Output $r.Content
        $ok = $true
        break
    } catch {}
    Start-Sleep -Seconds 2
}
if (-not $ok) { Write-Output 'API NAO respondeu em 60s' }
