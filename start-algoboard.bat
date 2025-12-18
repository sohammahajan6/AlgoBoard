@echo off
echo ========================================
echo  AlgoBoard - Starting Services
echo ========================================
echo.

echo [1/3] Starting Judge0 Docker containers...
docker-compose up -d
if %ERRORLEVEL% NEQ 0 (
    echo ERROR: Failed to start Docker containers
    echo Make sure Docker Desktop is running
    pause
    exit /b 1
)
echo Judge0 started successfully!
echo.

echo [2/3] Waiting for Judge0 to initialize...
timeout /t 5 /nobreak > nul
echo.

echo [3/3] Services are ready!
echo.
echo ========================================
echo  AlgoBoard is running:
echo ========================================
echo  - Judge0 API: http://localhost:2358
echo.
echo  Next steps:
echo  1. Open a new terminal and run: cd server ^&^& npm start
echo  2. Open another terminal and run: cd client ^&^& npm run dev
echo  3. Open your browser to: http://localhost:3000
echo.
echo  To stop Judge0: docker-compose down
echo ========================================
pause
