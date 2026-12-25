@echo off
title Hoc tieng Trung
echo Trang web dang chay tai http://localhost:8123/
echo Giu cua so nay mo trong luc xem. Dong cua so de tat.
python "%~dp0xem-thu.py" --mo
if errorlevel 1 pause
