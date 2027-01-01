@echo off
setlocal
title BALL-LAW
cd /d "%~dp0"
if not exist "server\index.js" goto zipte

rem Bilgisayarda yeni bir Node varsa o, yoksa arac klasorune inen kullanilir
set "SURUM=node-v24.24.0-win-x64"
set "OZET=97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc"
node -e "process.exit(process.versions.node.split('.')[0] - 20 >= 0 ? 0 : 1)" >nul 2>nul
if not errorlevel 1 goto paket
set "PATH=%~dp0arac\%SURUM%;%PATH%"
if exist "arac\%SURUM%\node.exe" goto paket

echo.
echo   Oyun ilk kez kuruluyor, birkac dakika surer. Sonra hemen gelir.
echo   Node.js iniyor...
if exist "arac\yeni" rmdir /s /q "arac\yeni"
mkdir "arac\yeni"
curl.exe -fL --retry 3 -# -o "arac\yeni\node.zip" "https://nodejs.org/dist/v24.24.0/%SURUM%.zip"
if errorlevel 1 goto inmedi
certutil -hashfile "arac\yeni\node.zip" SHA256 | findstr /i "%OZET%" >nul
if errorlevel 1 goto inmedi
tar.exe -xf "arac\yeni\node.zip" -C "arac\yeni"
if errorlevel 1 goto inmedi
move "arac\yeni\%SURUM%" "arac\%SURUM%" >nul
if errorlevel 1 goto inmedi
rmdir /s /q "arac\yeni"

:paket
if exist "node_modules\.package-lock.json" goto oyna
echo   Oyunun parcalari iniyor...
call npm install --omit=dev --no-audit --no-fund --loglevel=error
if errorlevel 1 goto inmedi

:oyna
node server/index.js --davet --ac
pause
exit /b

:inmedi
echo.
echo   Bir dosya inmedi. Internete bak, sonra baslat.bat dosyasini yeniden ac.
echo   Yine olmazsa Node.js'i https://nodejs.org adresinden elle kur.
pause
exit /b 1

:zipte
echo.
echo   Oyun hala zip'in icinde. Zip'e sag tikla, "Tumunu ayikla" de,
echo   cikan klasordeki baslat.bat dosyasini ac.
pause
exit /b 1
