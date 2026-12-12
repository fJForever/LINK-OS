@echo off
chcp 65001 >nul
title LINK·OS 家族一键同步构建与自检
cd /d "%~dp0"
node "%~dp0工具-同步构建.js"
echo.
pause
