# Voice-to-Order AI System - Multilingual Restaurant Ordering

A cutting-edge AI-powered voice ordering system with **multilingual support** for major Indian languages. This Alexa/Siri-like conversational AI allows users to place orders naturally using voice or text in their preferred language.

## 🌟 Key Features

### Multilingual Support

- 🌐 **10+ Languages**: English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Gujarati, Marathi, Punjabi
- 🔄 **Real-time Translation**: Automatic translation between user language and AI processing
- 🎙️ **Multilingual Voice Recognition**: Speak in any supported language
- 🔊 **Language-specific TTS**: Natural voice responses in user's language

### AI & Voice Features

- 🤖 **OpenAI GPT-4 Integration**: Advanced natural language understanding
- 🎤 **Whisper Speech Recognition**: High-accuracy multilingual speech-to-text
- 🔊 **Natural Voice Responses**: Alexa-like AI voice replies
- 💬 **Context-aware Conversations**: Remembers order history and preferences
- 🧠 **Smart Fallbacks**: Rule-based engine when AI is unavailable

### User Experience

- 🎨 **Multiple Themes**: Modern, Neon, and Dark modes
- 📱 **Fully Responsive**: Works on desktop, tablet, and mobile
- 🛒 **Smart Cart Management**: Real-time updates with inventory tracking
- ⌨️ **Keyboard Shortcuts**: Power user features
- 🎯 **Easy Language Switching**: On-the-fly language selection

## Voice Features

### Voice Recognition

- **Speech-to-Text**: Speak your orders naturally
- **Permission Management**: Automatic microphone permission requests
- **Error Handling**: Clear feedback for permission issues
- **Browser Support**: Works best with Chrome and Edge

### Voice Output (Text-to-Speech)

- **AI Voice Responses**: The AI speaks back like Alexa
- **Voice Toggle**: Mute/unmute AI voice responses
- **Multiple Voices**: Choose from available system voices
- **Natural Speech**: Optimized pitch, rate, and volume

### Voice Controls

- **Voice Button**: Click to start/stop voice recognition
- **Mute Button**: Toggle AI voice output on/off
- **Status Indicators**: Visual feedback for voice states
- **Keyboard Shortcuts**:
  - `Space`: Start/stop voice recognition
  - `Escape`: Stop voice recognition
  - `Ctrl+M`: Toggle voice mute/unmute

## 🚀 Quick Start

### Prerequisites

- **Node.js** v16.0 or higher
- **Python** 3.8 or higher
- **Modern Browser** (Chrome/Edge recommended)
- **OpenAI API Key** (required for full features)

### Installation

1. **Set up environment variables:**

   ```bash
   # Copy the template and add your OpenAI API key
   cp env_template.txt .env
   # Edit .env and add: OPENAI_API_KEY=sk-proj-YOUR_KEY_HERE
   ```

2. **Install dependencies:**

   ```bash
   # Python dependencies
   pip install -r requirements.txt

   # Node.js dependencies
   npm install
   ```

3. **Run the application:**

   ```bash
   # Terminal 1: Start Flask backend
   python app.py

   # Terminal 2: Start React frontend
   npm start
   ```

4. **Access the app:**
   ```
   Open http://localhost:3000 in your browser
   ```

📖 **For detailed setup instructions, see [SETUP_GUIDE.md](SETUP_GUIDE.md)**

## 🗣️ Supported Languages

| Language  | Code | Native Name | Status          |
| --------- | ---- | ----------- | --------------- |
| English   | en   | English     | ✅ Full Support |
| Hindi     | hi   | हिन्दी      | ✅ Full Support |
| Telugu    | te   | తెలుగు      | ✅ Full Support |
| Tamil     | ta   | தமிழ்       | ✅ Full Support |
| Kannada   | kn   | ಕನ್ನಡ       | ✅ Full Support |
| Malayalam | ml   | മലയാളം      | ✅ Full Support |
| Bengali   | bn   | বাংলা       | ✅ Full Support |
| Gujarati  | gu   | ગુજરાતી     | ✅ Full Support |
| Marathi   | mr   | मराठी       | ✅ Full Support |
| Punjabi   | pa   | ਪੰਜਾਬੀ      | ✅ Full Support |

## 💡 Usage Examples

### Voice Commands (Multilingual)

**English:**

```
"I want two pizzas and a cold drink"
"Add a burger with extra cheese"
"What's in my cart?"
"Checkout my order"
```

**Hindi (हिन्दी):**

```
"मुझे दो पिज़्ज़ा और एक ठंडा पेय चाहिए"
"अतिरिक्त चीज़ के साथ एक बर्गर जोड़ें"
"मेरी कार्ट में क्या है?"
```

**Telugu (తెలుగు):**

```
"నాకు రెండు పిజ్జాలు మరియు ఒక కోల్డ్ డ్రింక్ కావాలి"
"అదనపు చీజ్‌తో ఒక బర్గర్ జోడించండి"
```

**Tamil (தமிழ்):**

```
"எனக்கு இரண்டு பீட்சாக்கள் மற்றும் ஒரு குளிர்பானம் வேண்டும்"
"கூடுதல் சீஸ் உடன் ஒரு பர்கர் சேர்க்கவும்"
```

## Usage

### Voice Commands

The system understands natural language commands:

- **Ordering**: "I want a pizza", "Add a burger and fries", "Two pizzas please"
- **Cart Management**: "Show my cart", "Clear my cart", "Remove the pizza"
- **Checkout**: "Checkout my order", "I'm ready to pay"
- **General**: "What's on the menu?", "How much is my order?"

### Voice Controls

1. **Start Voice Recognition**: Click the microphone button or press `Space`
2. **Stop Voice Recognition**: Click the microphone button again or press `Escape`
3. **Toggle Voice Output**: Click the speaker button or press `Ctrl+M`
4. **Voice Status**: Check the header for voice status indicators

### Manual Ordering

- Click on any product card to add it to your cart
- Use the cart controls to adjust quantities
- Proceed to checkout when ready

## Menu Items

- **Cheese Pizza** ($12.99) - Classic cheese pizza with tomato sauce and mozzarella
- **Chicken Burger** ($8.99) - Juicy chicken patty with fresh vegetables
- **French Fries** ($4.99) - Crispy golden fries with seasoning
- **Coca-Cola** ($2.99) - Refreshing cola drink

## 🏗️ Architecture

### Tech Stack

**Frontend:**

- React 18
- Axios (API communication)
- Web Speech API (browser voice recognition)
- Lucide React (icons)

**Backend:**

- Flask (Python web framework)
- OpenAI GPT-4 (AI processing)
- OpenAI Whisper (speech-to-text)
- Google Translator (multilingual support)
- LangChain (AI orchestration)

**Database (Placeholder):**

- MongoDB configuration ready
- Not connected yet - prepared for future integration

### Key Components

```
├── Flask Backend (Port 5002)
│   ├── AI Planning Engine (agent/planner.py)
│   ├── Language Manager (backend/language_support.py)
│   ├── Speech Recognition (backend/speech_recognition.py)
│   └── MongoDB Placeholders (backend/mongodb_config.py)
│
├── React Frontend (Port 3000)
│   ├── Voice Interface (App.jsx)
│   ├── Language Selector (components/LanguageSelector.jsx)
│   ├── Audio Manager (hooks/useAudio.js)
│   └── Cart & Pricing (lib/pricing.js)
│
└── API Endpoints
    ├── /api/voice-order (multilingual order processing)
    ├── /api/languages (language list)
    ├── /api/translate (text translation)
    └── /api/speech-config (voice settings)
```

## 🔌 API Endpoints

### Main Endpoints

| Endpoint                | Method  | Description                             |
| ----------------------- | ------- | --------------------------------------- |
| `/api/health`           | GET     | System health check                     |
| `/api/languages`        | GET     | Get supported languages                 |
| `/api/languages/detect` | POST    | Detect text language                    |
| `/api/translate`        | POST    | Translate text                          |
| `/api/voice-order`      | POST    | Process voice/text order (multilingual) |
| `/api/speech-config`    | GET     | Get speech recognition config           |
| `/api/process`          | POST    | Legacy order processing                 |
| `/api/user/context`     | GET/PUT | User preferences & context              |

See [SETUP_GUIDE.md](SETUP_GUIDE.md) for detailed API documentation.

## 🚧 Future Enhancements

### Planned Features

- [ ] **MongoDB Integration**: Complete database connection for orders and users
- [ ] **Payment Gateway**: Real payment processing (Razorpay, Stripe)
- [ ] **User Authentication**: Login and user profiles
- [ ] **Order Tracking**: Real-time order status updates
- [ ] **Admin Dashboard**: Manage products, orders, and analytics
- [ ] **More Languages**: Additional Indian and international languages
- [ ] **Voice Biometrics**: User identification via voice
- [ ] **Offline Mode**: Progressive Web App with offline capabilities

### MongoDB Preparation

The system has placeholders ready for MongoDB:

- Schema definitions in `backend/mongodb_config.py`
- Set `MONGODB_ENABLED=true` in `.env` when ready
- Collections: orders, users, products, chat_history

## 🤝 Contributing

Contributions are welcome! Areas for improvement:

- Add more Indian languages
- Improve translation accuracy
- Optimize voice recognition
- Add new product categories
- Enhance UI/UX
- Write tests

## 📄 License

This project is licensed under the MIT License.

## 🆘 Support & Troubleshooting

For detailed troubleshooting, see [SETUP_GUIDE.md](SETUP_GUIDE.md).

**Common Issues:**

- Voice not working → Use Chrome/Edge browser
- Translation errors → Check internet connection
- API errors → Verify OpenAI API key in `.env`
- Port conflicts → Change ports in `.env`

## 📧 Contact

For questions or support, please refer to the documentation files:

- **Setup Guide**: [SETUP_GUIDE.md](SETUP_GUIDE.md)
- **Environment Template**: [env_template.txt](env_template.txt)

---

**Made with ❤️ for the future of voice-powered ordering**  
**Version 2.0 - Multilingual Edition** 🌍

## License

This project is licensed under the MIT License.
