# Voice-to-Order System - Complete Setup Guide

## 🚀 Overview

This is a comprehensive Voice-to-Order AI system with **multilingual support** for major Indian languages. Users can place orders using voice commands or text input in their preferred language.

### Supported Languages

- **English** (en)
- **Hindi** (hi) - हिन्दी
- **Telugu** (te) - తెలుగు
- **Tamil** (ta) - தமிழ்
- **Kannada** (kn) - ಕನ್ನಡ
- **Malayalam** (ml) - മലയാളം
- **Bengali** (bn) - বাংলা
- **Gujarati** (gu) - ગુજરાતી
- **Marathi** (mr) - मराठी
- **Punjabi** (pa) - ਪੰਜਾਬੀ

---

## 📋 Prerequisites

### System Requirements

- **Node.js**: v16.0 or higher
- **Python**: 3.8 or higher
- **pip**: Latest version
- **Modern Web Browser**: Chrome or Edge (recommended for voice features)

### Required Accounts

- **OpenAI Account**: For GPT-4 and Whisper API access
  - Sign up at: https://platform.openai.com/
  - Get your API key from: https://platform.openai.com/api-keys

---

## 🔧 Installation Steps

### Step 1: Clone or Download the Project

```bash
cd ordersystem
```

### Step 2: Set Up Environment Variables

1. **Copy the template file:**

   ```bash
   cp env_template.txt .env
   ```

2. **Edit `.env` file** and update with your OpenAI API key:

   ```bash
   # Use your favorite text editor
   nano .env
   # or
   code .env
   ```

3. **Your `.env` should look like this:**

   ```env
   # OpenAI API Configuration
   OPENAI_API_KEY=sk-proj-YOUR_ACTUAL_API_KEY_HERE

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
   ```

### Step 3: Install Python Dependencies

```bash
# Install all required packages
pip install -r requirements.txt

# If you encounter errors, try with pip3:
pip3 install -r requirements.txt
```

**Expected packages:**

- Flask and Flask-CORS (backend server)
- LangChain and OpenAI (AI processing)
- Translation libraries (multilingual support)
- Whisper (speech recognition)
- MongoDB drivers (placeholders, not connected yet)

### Step 4: Install Node.js Dependencies

```bash
# Install React and frontend dependencies
npm install
```

**Expected packages:**

- React and React-DOM
- Axios (API communication)
- Lucide-react (icons)
- React-scripts (build tools)

---

## ▶️ Running the Application

You need to run **TWO servers** simultaneously:

### Terminal 1: Start Flask Backend (AI Engine)

```bash
# Make sure you're in the project root directory
python app.py

# or if you're using python3:
python3 app.py
```

**Expected output:**

```
🌐 Language Manager initialized. Translation enabled: True
   Supported languages: en, hi, te, ta, kn, ml, bn, gu, mr, pa
🎤 Speech Recognizer initialized with Whisper
   Supported languages: 10
✅ Flask starting. OpenAI key: Set | Rule-engine only: False | Multilingual: True
✅ Multilingual support initialized
ℹ️ MongoDB integration is disabled (placeholder mode)
✅ OpenAI LLM initialized for health checks
Starting Flask server on port 5002 ...
 * Running on http://0.0.0.0:5002
```

### Terminal 2: Start React Frontend

```bash
# In a new terminal, from the project root
npm start
```

**Expected output:**

```
Compiled successfully!

You can now view neo-bistro-ai in the browser.

  Local:            http://localhost:3000
  On Your Network:  http://192.168.x.x:3000
```

---

## 🎯 Using the System

### 1. Access the Application

Open your browser and navigate to:

```
http://localhost:3000
```

### 2. Select Your Language

- Click on the **Language Selector** (Globe icon) in the header
- Choose your preferred language from the dropdown
- The system will automatically:
  - Translate your voice input to English for AI processing
  - Translate AI responses back to your language
  - Update speech recognition to your language

### 3. Place Orders Using Voice

1. **Click the Microphone button** or press **Spacebar**
2. **Speak your order** in your selected language:

   **English Examples:**

   - "I want two pizzas"
   - "Add a burger and fries"
   - "Show me the menu"
   - "What's my total?"

   **Hindi Examples (हिन्दी):**

   - "मुझे दो पिज़्ज़ा चाहिए"
   - "एक बर्गर और फ्राइज़ डालें"
   - "मेनू दिखाओ"

   **Telugu Examples (తెలుగు):**

   - "నాకు రెండు పిజ్జాలు కావాలి"
   - "ఒక బర్గర్ మరియు ఫ్రైస్ జోడించండి"

3. **The AI will respond** in your language via both:
   - Text display
   - Voice output (text-to-speech)

### 4. Place Orders Using Text

- Type your order in the chat input box
- Press **Enter** or click the **Send button**
- Works in any supported language

### 5. Manage Your Cart

- View items in the sidebar
- Adjust quantities with +/- buttons
- Remove items
- Clear entire cart
- Proceed to checkout

### 6. Checkout

- Click **Checkout** button
- Fill in delivery address
- Choose payment method (simulated)
- Review order total
- Confirm order

---

## 🎛️ Features and Controls

### Voice Controls

- **Microphone Button**: Toggle voice recognition
- **Voice Mute Button**: Mute/unmute AI voice responses
- **Language Selector**: Change language on the fly

### Keyboard Shortcuts

- **Spacebar**: Start/stop voice recognition
- **Escape**: Stop voice recognition
- **Ctrl + M**: Toggle voice mute
- **Enter**: Send text message

### Input/Output Modes

- **Voice Only**: Voice input and output only
- **Text Only**: Text input and output only
- **Both**: Combined voice and text (default)

### Themes

- **Modern** (🍊): Clean orange theme
- **Neon** (🧬): Futuristic purple theme
- **Dark** (🌙): Dark mode

---

## 🧪 Testing the System

### Test Voice Recognition

1. Select different languages
2. Speak simple orders
3. Verify transcription accuracy
4. Check AI responses

### Test Translation

Try ordering in different languages:

```bash
# English
"I want one pizza"

# Hindi
"मुझे एक पिज़्ज़ा चाहिए"

# Tamil
"எனக்கு ஒரு பீட்சா வேண்டும்"
```

### Test API Endpoints

```bash
# Health check
curl http://localhost:5002/api/health

# Get languages
curl http://localhost:5002/api/languages

# Test translation
curl -X POST http://localhost:5002/api/translate \
  -H "Content-Type: application/json" \
  -d '{
    "text": "I want pizza",
    "source_lang": "en",
    "target_lang": "hi"
  }'
```

---

## 🐛 Troubleshooting

### Backend Issues

**Problem: "ModuleNotFoundError" for Python packages**

```bash
# Solution: Install missing package
pip install <package-name>

# Or reinstall all:
pip install -r requirements.txt --upgrade
```

**Problem: "OPENAI_API_KEY not set"**

```bash
# Solution: Check .env file exists and has correct key
cat .env | grep OPENAI_API_KEY
```

**Problem: Flask not starting on port 5002**

```bash
# Solution: Kill process using port 5002
lsof -ti:5002 | xargs kill -9

# Or change port in .env:
AGENT_FLASK_PORT=5003
```

### Frontend Issues

**Problem: "Cannot find module 'react'"**

```bash
# Solution: Reinstall node modules
rm -rf node_modules package-lock.json
npm install
```

**Problem: Speech recognition not working**

- **Cause**: Browser doesn't support Web Speech API
- **Solution**: Use Chrome or Edge browser
- **Note**: Firefox has limited support

**Problem: Microphone access denied**

- Click the lock icon in browser address bar
- Allow microphone access
- Refresh the page

### Translation Issues

**Problem: Translation not working**

```bash
# Check if language support is initialized
# Look for this in Flask logs:
✅ Multilingual support initialized
```

**Problem: Language not detected correctly**

- Speak more clearly
- Use simple sentences
- Try typing instead of speaking
- Select language manually

---

## 📚 API Documentation

### Available Endpoints

#### 1. Health Check

```
GET /api/health
```

Returns system health status.

#### 2. Get Languages

```
GET /api/languages
```

Returns list of supported languages.

#### 3. Detect Language

```
POST /api/languages/detect
Body: { "text": "your text here" }
```

Detects language of given text.

#### 4. Translate Text

```
POST /api/translate
Body: {
  "text": "your text",
  "source_lang": "en",
  "target_lang": "hi"
}
```

Translates text between languages.

#### 5. Voice Order (Main Endpoint)

```
POST /api/voice-order
Headers:
  X-User-Id: user_session_id
  X-User-Language: language_code
Body: {
  "message": "order text",
  "language": "language_code"
}
```

Processes voice/text orders with translation.

#### 6. Speech Config

```
GET /api/speech-config?language=hi
```

Returns speech recognition configuration for browser.

---

## 🗄️ MongoDB Integration (Future)

**Current Status:** Placeholders only, NOT connected

**When Ready:**

1. Install MongoDB
2. Set `MONGODB_ENABLED=true` in `.env`
3. Configure connection string in `MONGODB_HOST`
4. The system will automatically start saving:
   - Orders
   - User profiles
   - Chat history
   - Product catalog

**Schema files are ready in:**

- `backend/mongodb_config.py`

---

## 🔒 Security Notes

### API Key Security

- **Never commit `.env` file** to version control
- Keep your OpenAI API key secret
- Rotate keys regularly
- Set usage limits in OpenAI dashboard

### CORS Configuration

Currently set to allow all origins (`*`) for development.

**For production:**

```python
# In app.py, update CORS:
CORS(app, resources={r"/*": {"origins": ["https://yourdomain.com"]}})
```

---

## 📊 Performance Optimization

### For Better Voice Recognition

1. Use a good quality microphone
2. Speak in a quiet environment
3. Speak clearly and at moderate speed
4. Use shorter sentences

### For Faster Translation

- Translation uses Google Translate API
- First translation may be slower
- Subsequent translations are faster
- Consider caching common phrases

### For Lower OpenAI Costs

- Set `RULE_ENGINE_ONLY=true` for simple orders
- Use `gpt-4o-mini` model (cheaper than GPT-4)
- Adjust `MAX_HISTORY_TURNS` to limit context

---

## 🆘 Support

### Common Questions

**Q: Can I use this offline?**
A: No, requires internet for:

- OpenAI API (AI processing)
- Translation services
- Speech recognition (Whisper)

**Q: Which language works best?**
A: English has best accuracy. Hindi, Telugu, and Tamil are well-supported. Other languages may have varying accuracy.

**Q: Can I add more languages?**
A: Yes! Edit `SUPPORTED_LANGUAGES` in `backend/language_support.py`

**Q: How much does OpenAI cost?**
A: Depends on usage. GPT-4o-mini is ~$0.15 per 1M input tokens. Monitor usage in OpenAI dashboard.

---

## 📝 Development

### Project Structure

```
ordersystem/
├── app.py                     # Flask backend (main server)
├── agent/
│   └── planner.py            # AI planning and NLP logic
├── backend/
│   ├── language_support.py   # Translation & language detection
│   ├── speech_recognition.py # Whisper integration
│   └── mongodb_config.py     # Database placeholders
├── src/
│   ├── App.jsx               # React main component
│   ├── components/
│   │   └── LanguageSelector.jsx
│   ├── hooks/
│   │   └── useAudio.js       # Audio management
│   ├── lib/
│   │   └── pricing.js        # Price calculations
│   └── styles/               # CSS files
├── public/
│   └── index.html            # HTML template
├── requirements.txt          # Python dependencies
├── package.json             # Node.js dependencies
└── .env                     # Environment variables (create this!)
```

### Adding New Features

1. **Backend**: Edit `app.py` or add new modules in `backend/`
2. **Frontend**: Edit `src/App.jsx` or add components in `src/components/`
3. **AI Logic**: Modify `agent/planner.py`
4. **Styling**: Edit CSS files in `src/` and `src/styles/`

---

## ✅ Final Checklist

Before using the system, ensure:

- [ ] `.env` file created with valid OpenAI API key
- [ ] Python dependencies installed (`pip install -r requirements.txt`)
- [ ] Node dependencies installed (`npm install`)
- [ ] Flask backend running on port 5002
- [ ] React frontend running on port 3000
- [ ] Browser microphone access granted
- [ ] Using Chrome or Edge browser
- [ ] Internet connection active

---

## 🎉 You're Ready!

Your Voice-to-Order system with multilingual support is now set up!

Start ordering in your preferred language and enjoy the futuristic AI-powered experience! 🚀

For issues or questions, check the troubleshooting section above.

---

**Last Updated:** October 2025  
**Version:** 2.0 (Multilingual Edition)
