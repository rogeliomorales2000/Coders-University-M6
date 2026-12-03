$token = '619cbf4453024eb6a061163b81d02b1e.9Cb6P94u7I5TNAvQP6f1o_-k'
foreach ($model in @('glm-5.3-flash:cloud','gemma4:31b')) {
    $body = @{
        model = $model
        messages = @(@{ role='user'; content='Oi' })
        stream = $false
    } | ConvertTo-Json -Depth 4
    try {
        $r = Invoke-WebRequest -Uri 'https://ollama.com/api/chat' -Method POST -Headers @{ 'Authorization' = "Bearer $token"; 'Content-Type' = 'application/json' } -Body $body -TimeoutSec 60 -UseBasicParsing
        Write-Output "MODELO $model -> HTTP $($r.StatusCode): $($r.Content)"
    } catch {
        $code = $_.Exception.Response.StatusCode.value__
        Write-Output "MODELO $model -> ERRO $code : $($_.ErrorDetails.Message)"
    }
}
