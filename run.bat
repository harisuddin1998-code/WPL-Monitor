@echo off
title EduManage (Flask)
cd /d "%~dp0"
if not exist venv\Scripts\python.exe (
  echo Creating Python environment, first time only...
  py -3 -m venv venv || python -m venv venv
)
venv\Scripts\python.exe -c "import flask, pymysql, bcrypt" 2>nul || venv\Scripts\python.exe -m pip install -r requirements.txt
start "" http://localhost:5050
venv\Scripts\python.exe app.py
pause
