$body = Get-Content 'C:\Users\Administrator\Desktop\modulo-6-Coders-University\my-turborepo\message.json' -Raw
$response = Invoke-WebRequest -Uri 'http://127.0.0.1:8080/agents/7c7b479b-8281-43a0-9ae5-aa114e60a9c6/conversations/9904256d-528a-46b4-bd1b-2962acf5566a/messages' -Method POST -Headers @{ 'Content-Type' = 'application/json' } -Body $body -UseBasicParsing -TimeoutSec 60
Write-Output "Status: $($response.StatusCode)"
Write-Output "Body: $($response.Content)"
