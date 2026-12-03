@echo off
title Monitor (shared on the network)
cd /d "%~dp0"
if not exist venv\Scripts\python.exe (
  echo Creating Python environment, first time only...
  py -3 -m venv venv || python -m venv venv
)
venv\Scripts\python.exe -c "import flask, pymysql, bcrypt" 2>nul || venv\Scripts\python.exe -m pip install -r requirements.txt
rem Same app as run.bat, but reachable from other devices on this Wi-Fi / network.
rem The addresses to type on the other device are printed below.
set MONITOR_HOST=0.0.0.0
start "" http://localhost:5050
venv\Scripts\python.exe app.py
pause
