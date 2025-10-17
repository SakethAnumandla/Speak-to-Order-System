#!/bin/bash

# Voice-to-Order System - Environment Setup Script
# This script helps create the .env file with proper configuration

echo "======================================"
echo "Voice-to-Order System - Setup"
echo "======================================"
echo ""

# Check if .env already exists
if [ -f ".env" ]; then
    echo "⚠️  .env file already exists!"
    read -p "Do you want to overwrite it? (y/n): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Setup cancelled. Existing .env file preserved."
        exit 0
    fi
    echo "Backing up existing .env to .env.backup..."
    cp .env .env.backup
fi

# Get OpenAI API Key
echo ""
echo "📝 Please enter your OpenAI API Key:"
echo "(You can get it from: https://platform.openai.com/api-keys)"
echo ""
read -p "OpenAI API Key: " api_key

# Validate API key format (basic check)
if [[ ! $api_key =~ ^sk-proj- ]]; then
    echo "⚠️  Warning: API key doesn't start with 'sk-proj-'"
    echo "   Make sure you entered the correct key."
    read -p "Continue anyway? (y/n): " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Setup cancelled."
        exit 1
    fi
fi

# Create .env file
echo ""
echo "Creating .env file..."

cat > .env << EOF
# OpenAI API Configuration
OPENAI_API_KEY=$api_key

# AI Agent Configuration
AGENT_MODEL=gpt-4o-mini
AGENT_TEMP=0.3
RULE_ENGINE_ONLY=false

# Server Configuration
AGENT_FLASK_PORT=5002
AGENT_NODE_BASE=http://localhost:3001

# Session Configuration
CHAT_HISTORY_FILE=chat_history.json
USER_CONTEXT_FILE=user_context.json
MAX_HISTORY_TURNS=40

# MongoDB Configuration (Placeholders - Do NOT connect yet)
MONGODB_ENABLED=false
MONGODB_HOST=mongodb://localhost:27017
MONGODB_DATABASE=voice_order_system
MONGODB_COLLECTION_ORDERS=orders
MONGODB_COLLECTION_USERS=users
MONGODB_COLLECTION_PRODUCTS=products
MONGODB_COLLECTION_CHAT_HISTORY=chat_history

# Language Configuration
DEFAULT_LANGUAGE=en
SUPPORTED_LANGUAGES=en,hi,te,ta,kn,ml,bn,gu,mr,pa
ENABLE_TRANSLATION=true
ENABLE_WHISPER=true

# Voice Configuration
TTS_ENABLED=true
STT_ENABLED=true
VOICE_LANGUAGE=en-IN
EOF

echo ""
echo "✅ .env file created successfully!"
echo ""
echo "Next steps:"
echo "1. Install Python dependencies: pip install -r requirements.txt"
echo "2. Install Node dependencies: npm install"
echo "3. Start Flask backend: python app.py"
echo "4. Start React frontend: npm start"
echo ""
echo "For detailed instructions, see SETUP_GUIDE.md"
echo ""
echo "======================================"
echo "Setup Complete!"
echo "======================================"

