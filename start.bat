@echo off
cd /d "%~dp0"
start "" /b cmd /c "timeout /t 1 /nobreak >nul & start http://127.0.0.1:8080"
python serve.py
