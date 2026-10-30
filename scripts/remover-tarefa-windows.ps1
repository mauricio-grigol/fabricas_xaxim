# Script PowerShell para remover a Tarefa Agendada no Windows

$taskName = "ResiduoBag_SyncDW"

Write-Host "Removendo tarefa agendada '$taskName'..." -ForegroundColor Yellow
$command = "schtasks /delete /tn `"$taskName`" /f"
Invoke-Expression $command

if ($LASTEXITCODE -eq 0) {
    Write-Host "[SUCESSO] Tarefa '$taskName' removida com exito." -ForegroundColor Green
} else {
    Write-Host "[INFO] A tarefa nao foi encontrada ou ja foi removida." -ForegroundColor Gray
}
