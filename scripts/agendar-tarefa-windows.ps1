# Script PowerShell para criar a Tarefa Agendada no Windows
# Executa a sincronizacao do Data Warehouse a cada 30 minutos em segundo plano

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
Write-Host "Tarefa  : $taskName (a cada 30 minutos)" -ForegroundColor White
Write-Host ""

# Utiliza schtasks para compatibilidade universal no Windows (Windows 10, 11 e Server)
$command = "schtasks /create /tn `"$taskName`" /tr `"`"$batchPath`"`" /sc minute /mo 30 /f"

Write-Host "Registrando tarefa no Agendador do Windows..." -ForegroundColor Yellow
Invoke-Expression $command

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "[SUCESSO] Tarefa agendada com sucesso!" -ForegroundColor Green
    Write-Host "O script sera executado automaticamente a cada 30 minutos em segundo plano." -ForegroundColor Green
    Write-Host "Os registros de execucao ficam salvos em: $projectDir\logs\dw-sync.log" -ForegroundColor White
    Write-Host ""
    Write-Host "Para verificar o status da tarefa a qualquer momento:" -ForegroundColor Gray
    Write-Host "  schtasks /query /tn `"$taskName`"" -ForegroundColor Gray
    Write-Host "Para executar manualmente agora:" -ForegroundColor Gray
    Write-Host "  schtasks /run /tn `"$taskName`"" -ForegroundColor Gray
} else {
    Write-Host ""
    Write-Host "[AVISO] Nao foi possivel registrar com o usuario atual." -ForegroundColor Yellow
    Write-Host "Se necessario, abra o PowerShell como Administrador e execute novamente este script:" -ForegroundColor Yellow
    Write-Host "  powershell -ExecutionPolicy Bypass -File .\scripts\agendar-tarefa-windows.ps1" -ForegroundColor White
}
