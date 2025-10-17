@echo off
REM Voice-to-Order System - Environment Setup Script (Windows)
REM This script helps create the .env file with proper configuration

echo ======================================
echo Voice-to-Order System - Setup
echo ======================================
echo.

REM Check if .env already exists
if exist .env (
    echo WARNING: .env file already exists!
    set /p overwrite="Do you want to overwrite it? (y/n): "
    if /i not "%overwrite%"=="y" (
        echo Setup cancelled. Existing .env file preserved.
        exit /b 0
    )
    echo Backing up existing .env to .env.backup...
    copy .env .env.backup >nul
)

REM Get OpenAI API Key
echo.
echo Please enter your OpenAI API Key:
echo (You can get it from: https://platform.openai.com/api-keys)
echo.
set /p api_key="OpenAI API Key: "

REM Create .env file
echo.
echo Creating .env file...

(
echo # OpenAI API Configuration
echo OPENAI_API_KEY=%api_key%
echo.
echo # AI Agent Configuration
echo AGENT_MODEL=gpt-4o-mini
echo AGENT_TEMP=0.3
echo RULE_ENGINE_ONLY=false
echo.
echo # Server Configuration
echo AGENT_FLASK_PORT=5002
echo AGENT_NODE_BASE=http://localhost:3001
echo.
echo # Session Configuration
echo CHAT_HISTORY_FILE=chat_history.json
echo USER_CONTEXT_FILE=user_context.json
echo MAX_HISTORY_TURNS=40
echo.
echo # MongoDB Configuration (Placeholders - Do NOT connect yet^)
echo MONGODB_ENABLED=false
echo MONGODB_HOST=mongodb://localhost:27017
echo MONGODB_DATABASE=voice_order_system
echo MONGODB_COLLECTION_ORDERS=orders
echo MONGODB_COLLECTION_USERS=users
echo MONGODB_COLLECTION_PRODUCTS=products
echo MONGODB_COLLECTION_CHAT_HISTORY=chat_history
echo.
echo # Language Configuration
echo DEFAULT_LANGUAGE=en
echo SUPPORTED_LANGUAGES=en,hi,te,ta,kn,ml,bn,gu,mr,pa
echo ENABLE_TRANSLATION=true
echo ENABLE_WHISPER=true
echo.
echo # Voice Configuration
echo TTS_ENABLED=true
echo STT_ENABLED=true
echo VOICE_LANGUAGE=en-IN
) > .env

echo.
echo .env file created successfully!
echo.
echo Next steps:
echo 1. Install Python dependencies: pip install -r requirements.txt
echo 2. Install Node dependencies: npm install
echo 3. Start Flask backend: python app.py
echo 4. Start React frontend: npm start
echo.
echo For detailed instructions, see SETUP_GUIDE.md
echo.
echo ======================================
echo Setup Complete!
echo ======================================
pause

