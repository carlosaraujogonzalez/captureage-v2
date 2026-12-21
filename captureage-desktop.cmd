@echo off
setlocal
cd /d "%~dp0"
echo Iniciando CaptureAgeV2 para Steam. Deja abierta esta ventana.
call mvnw.cmd -Pdesktop spring-boot:run "-Dspring-boot.run.profiles=desktop" "-Dspring-boot.run.jvmArguments=-Djava.awt.headless=false"
if errorlevel 1 (
  echo No se pudo iniciar. Comprueba que tienes JDK 25 y revisa el mensaje anterior.
  pause
  exit /b 1
)
