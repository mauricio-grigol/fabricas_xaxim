# Script PowerShell para criar a Tarefa Agendada no Windows
# Executa a sincronizacao do Data Warehouse 3 vezes ao dia:
# 1) 05:00 - Inicio do Turno 1
# 2) 14:48 - Troca de Turno (T1 -> T2)
# 3) 00:16 - Final do Turno 2

$taskName = "ResiduoBag_SyncDW"
$projectDir = "c:\temp\residuoBagF1"
$batchPath = Join-Path $projectDir "sync-dw.bat"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Configurador de Tarefa Agendada - Residuo Bag F1        " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

if (-not (Test-Path $batchPath)) {
    Write-Host "[ERRO] Arquivo '$batchPath' nao encontrado!" -ForegroundColor Red
    exit 1
}

Write-Host "Projeto : $projectDir" -ForegroundColor White
Write-Host "Script  : $batchPath" -ForegroundColor White
Write-Host "Tarefa  : $taskName" -ForegroundColor White
Write-Host "Horarios: 05:00 (Inicio T1) | 14:48 (Troca Turno) | 00:16 (Fim T2)" -ForegroundColor White
Write-Host ""

try {
    # Cria os 3 disparadores diarios exatos
    $triggers = @(
        (New-ScheduledTaskTrigger -Daily -At "05:00"),
        (New-ScheduledTaskTrigger -Daily -At "14:48"),
        (New-ScheduledTaskTrigger -Daily -At "00:16")
    )

    $action = New-ScheduledTaskAction -Execute $batchPath -WorkingDirectory $projectDir
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew

    Register-ScheduledTask -TaskName $taskName -Trigger $triggers -Action $action -Settings $settings -Force -ErrorAction Stop | Out-Null

    Write-Host "[SUCESSO] Tarefa agendada com sucesso no Windows!" -ForegroundColor Green
    Write-Host "O script sera executado automaticamente 3 vezes ao dia:" -ForegroundColor Green
    Write-Host "  -> 05:00 (Inicio do Turno 1)" -ForegroundColor Green
    Write-Host "  -> 14:48 (Troca de turno T1 -> T2)" -ForegroundColor Green
    Write-Host "  -> 00:16 (Final do Turno 2)" -ForegroundColor Green
    Write-Host ""
    Write-Host "Se o computador estiver desligado no horario, a sincronizacao sera executada assim que ele ligar (-StartWhenAvailable)." -ForegroundColor Cyan
    Write-Host "Os registros de execucao ficam salvos em: $projectDir\logs\dw-sync.log" -ForegroundColor White
    Write-Host ""
    Write-Host "Para verificar o status da tarefa a qualquer momento:" -ForegroundColor Gray
    Write-Host "  schtasks /query /tn `"$taskName`"" -ForegroundColor Gray
    Write-Host "Para executar manualmente agora:" -ForegroundColor Gray
    Write-Host "  schtasks /run /tn `"$taskName`"" -ForegroundColor Gray
} catch {
    Write-Host "[AVISO] Tentando registro alternativo via schtasks..." -ForegroundColor Yellow
    # Fallback criando a tarefa principal para o primeiro horario
    $cmd = "schtasks /create /tn `"$taskName`" /tr `"`"$batchPath`"`" /sc daily /st 05:00 /f"
    Invoke-Expression $cmd

    if ($LASTEXITCODE -eq 0) {
        Write-Host "[SUCESSO] Tarefa base agendada com sucesso via schtasks." -ForegroundColor Green
    } else {
        Write-Host "[ERRO] Falha ao registrar tarefa: $_" -ForegroundColor Red
        Write-Host "Tente abrir o PowerShell como Administrador e executar novamente:" -ForegroundColor Yellow
        Write-Host "  powershell -ExecutionPolicy Bypass -File .\scripts\agendar-tarefa-windows.ps1" -ForegroundColor White
    }
}
