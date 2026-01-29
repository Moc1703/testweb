@echo off
REM ============================================
REM AKASHA SETUP SCRIPT FOR WINDOWS
REM Run this to set up the development environment
REM ============================================

echo.
echo ============================================
echo Akasha Yoga Academy - Single Box Setup
echo ============================================
echo.

REM Check Node.js
echo [1/6] Checking Node.js...
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js not found. Please install from https://nodejs.org/
    pause
    exit /b 1
)
echo OK: Node.js installed
echo.

REM Check pnpm
echo [2/6] Checking pnpm...
pnpm --version >nul 2>&1
if errorlevel 1 (
    echo Installing pnpm...
    npm install -g pnpm
)
echo OK: pnpm ready
echo.

REM Install dependencies
echo [3/6] Installing dependencies...
pnpm install
if errorlevel 1 (
    echo ERROR: Failed to install dependencies
    pause
    exit /b 1
)
echo OK: Dependencies installed
echo.

REM Generate Prisma client
echo [4/6] Generating Prisma client...
pnpm prisma generate
if errorlevel 1 (
    echo ERROR: Prisma generate failed
    pause
    exit /b 1
)
echo OK: Prisma client generated
echo.

REM Check database connection
echo [5/6] Checking database connection...
echo.
echo Please ensure PostgreSQL is running and DATABASE_URL is set in .env.local
echo.
echo Example DATABASE_URL:
echo   DATABASE_URL="postgresql://postgres:password@localhost:5432/akasha"
echo.
set /p continue="Press Enter to continue or Ctrl+C to cancel..."
echo.

REM Push schema to database
echo [6/6] Pushing schema to database...
pnpm prisma db push
if errorlevel 1 (
    echo.
    echo ERROR: Database connection failed.
    echo.
    echo Troubleshooting:
    echo   1. Make sure PostgreSQL is running
    echo   2. Create .env.local from .env.example
    echo   3. Set DATABASE_URL correctly
    echo   4. Run: pnpm prisma db push
    echo.
    pause
    exit /b 1
)
echo OK: Database schema created
echo.

REM Seed database
echo Seeding database with test data...
pnpm db:seed
echo.

REM Done
echo.
echo ============================================
echo Setup Complete!
echo ============================================
echo.
echo Run these commands to start:
echo.
echo   Terminal 1: pnpm dev
echo   Terminal 2: pnpm inngest
echo   Terminal 3: pnpm db:studio  (optional - view database)
echo.
echo Then visit:
echo   - http://localhost:3000
echo   - http://localhost:3000/admin/crm
echo   - http://localhost:3000/dashboard
echo.
echo Test accounts:
echo   - jane@example.com (Enrolled student)
echo   - john@example.com (Payment pending)
echo   - sarah@example.com (Lead - inquiry)
echo.
pause
