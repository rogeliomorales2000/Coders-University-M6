$log = 'C:\Users\Administrator\Desktop\modulo-6-Coders-University\my-turborepo\api-dev.log'
$err = 'C:\Users\Administrator\Desktop\modulo-6-Coders-University\my-turborepo\api-dev-err.log'
$bun = 'C:\Users\Administrator\AppData\Roaming\npm\bun.cmd'
$p = Start-Process -FilePath $bun -ArgumentList 'run','dev' -WorkingDirectory 'C:\Users\Administrator\Desktop\modulo-6-Coders-University\my-turborepo\apps\api' -RedirectStandardOutput $log -RedirectStandardError $err -WindowStyle Hidden -PassThru
Write-Output "PID: $($p.Id)"
