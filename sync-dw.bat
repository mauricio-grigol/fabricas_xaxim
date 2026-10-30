@echo off
setlocal
cd /d "%~dp0"

REM Garante que a pasta de logs existe
if not exist "logs" mkdir "logs"

set "LOGFILE=%~dp0logs\dw-sync.log"

echo ====================================================== >> "%LOGFILE%"
echo [%DATE% %TIME%] Iniciando sincronizacao DW -> Supabase >> "%LOGFILE%"

REM Executa a sincronizacao via npm
call npm run sync:dw >> "%LOGFILE%" 2>&1
set EXIT_CODE=%ERRORLEVEL%

if %EXIT_CODE% EQU 0 (
    echo [%DATE% %TIME%] Sincronizacao finalizada com SUCESSO. >> "%LOGFILE%"
) else (
    echo [%DATE% %TIME%] ERRO: Falha na sincronizacao. Codigo de saida: %EXIT_CODE% >> "%LOGFILE%"
)
echo ====================================================== >> "%LOGFILE%"

exit /b %EXIT_CODE%
