$token = '619cbf4453024eb6a061163b81d02b1e.9Cb6P94u7I5TNAvQP6f1o_-k'
$body = @{
    model = 'gemma4:31b'
    messages = @(@{ role='user'; content='Ola, responda com uma frase curta.' })
    stream = $false
} | ConvertTo-Json -Depth 4
try {
    $r = Invoke-WebRequest -Uri 'https://ollama.com/api/chat' -Method POST -Headers @{ 'Authorization' = "Bearer $token"; 'Content-Type' = 'application/json' } -Body $body -TimeoutSec 60 -UseBasicParsing
    Write-Output "HTTP $($r.StatusCode)"
    Write-Output $r.Content
} catch {
    Write-Output "ERRO: $($_.Exception.Message)"
    if ($_.ErrorDetails.Message) { Write-Output $_.ErrorDetails.Message }
}
