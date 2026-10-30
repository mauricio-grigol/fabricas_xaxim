@echo off
setlocal
cd /d "%~dp0"

echo ======================================================
echo   SINCRONIZADOR DW RAFITEC -> SUPABASE (F1)
echo ======================================================
echo.

call npm run sync:dw
set EXIT_CODE=%ERRORLEVEL%

echo.
if %EXIT_CODE% EQU 0 (
    echo [SUCESSO] Sincronizacao concluida com exito!
    echo Esta janela fechara em 5 segundos...
    timeout /t 5 >nul
) else (
    echo [ERRO] Ocorreu uma falha na sincronizacao (Codigo: %EXIT_CODE%).
    echo Verifique se as credenciais no .env.local estao corretas
    echo e se o computador esta conectado na rede corporativa.
    echo.
    pause
)

exit /b %EXIT_CODE%
