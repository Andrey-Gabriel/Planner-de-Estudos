# Instala (ou atualiza) o planner no Windows: uma tarefa agendada que o sobe ao entrar no Windows, sem janela.
# Rode da pasta do projeto, no PowerShell:  powershell -ExecutionPolicy Bypass -File instalar\windows.ps1
# Precisa antes: Java 21+ e MariaDB com o banco criado (veja instalar/LEIA-ME.md).
$ErrorActionPreference = 'Stop'

$Porta = 8090
$Destino = Join-Path $env:LOCALAPPDATA 'Planner'
$Tarefa = 'Planner de Estudos'

$Java = Get-Command javaw.exe -ErrorAction SilentlyContinue
if (-not $Java) { throw 'javaw.exe não encontrado no PATH (instale o Java 21 ou mais novo).' }

Set-Location (Join-Path $PSScriptRoot '..')
Write-Host 'Gerando o .jar...'
& .\mvnw.cmd -q -DskipTests package
if ($LASTEXITCODE -ne 0) { throw 'O build falhou.' }

# Para a versão antiga antes de trocar o .jar (o Windows não deixa sobrescrever arquivo em uso).
if (Get-ScheduledTask -TaskName $Tarefa -ErrorAction SilentlyContinue) {
    Stop-ScheduledTask -TaskName $Tarefa
    Start-Sleep -Seconds 2
}
New-Item -ItemType Directory -Force -Path $Destino | Out-Null
Copy-Item (Get-ChildItem target\planner-*.jar | Select-Object -First 1).FullName (Join-Path $Destino 'planner.jar') -Force

# javaw: Java sem janela de console. Reinicia sozinho se cair (ex.: MariaDB ainda subindo).
$Acao = New-ScheduledTaskAction -Execute $Java.Source -Argument "-jar `"$Destino\planner.jar`" --server.port=$Porta" -WorkingDirectory $Destino
$Gatilho = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$Config = New-ScheduledTaskSettingsSet -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Register-ScheduledTask -TaskName $Tarefa -Action $Acao -Trigger $Gatilho -Settings $Config -Force | Out-Null
Start-ScheduledTask -TaskName $Tarefa

Write-Host "Pronto: o planner sobe sozinho ao entrar no Windows, em http://localhost:$Porta"
Write-Host "Parar: Stop-ScheduledTask '$Tarefa'    Remover: Unregister-ScheduledTask '$Tarefa'"
