@echo off
setlocal
cd /d "%~dp0"
if exist "AI Teleprompter.exe" goto launch
where npm.cmd >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 22 or newer and retry.
 pause
 exit /b 1
)
if not exist "node_modules\electron\dist\electron.exe" (
 call npm.cmd ci --no-audit --no-fund
 if errorlevel 1 (
  pause
  exit /b 1
 )
)
:launch
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; if (!$env:DASHSCOPE_API_KEY) { $s=Read-Host 'DashScope API Key' -AsSecureString; $env:DASHSCOPE_API_KEY=[Net.NetworkCredential]::new('', $s).Password }; if (!$env:DASHSCOPE_API_KEY) {exit 1}; if(Test-Path -LiteralPath '.\AI Teleprompter.exe'){ & '.\AI Teleprompter.exe' }else{ & '.\node_modules\electron\dist\electron.exe' '.' }"
if errorlevel 1 pause
