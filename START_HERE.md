# 🚀 START HERE - Quick Launch Guide

## ⚡ Get Your Voice-to-Order System Running in 3 Minutes!

### ✅ Prerequisites Check

Before you start, make sure you have:

- [x] **Node.js** installed (v16+) - Check: `node --version`
- [x] **Python** installed (3.8+) - Check: `python --version`
- [x] **OpenAI API Key** - You already have it!

---

## 📝 Step 1: Create .env File (Choose ONE method)

### Option A: Use the Setup Script (Easiest! ⭐)

**Mac/Linux:**

```bash
chmod +x create_env.sh
./create_env.sh
```

**Windows:**

```cmd
create_env.bat
```

The script will:

- Prompt you for your OpenAI API key
- Create `.env` automatically
- Backup any existing `.env` file

### Option B: Manual Creation (Alternative)

**Mac/Linux:**

```bash
cp env_template.txt .env
nano .env
```

**Windows:**

```cmd
copy env_template.txt .env
notepad .env
```

Then replace `YOUR_ACTUAL_API_KEY_HERE` with:

```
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
```

---

## 📦 Step 2: Install Dependencies

Run these commands in your project directory:

```bash
# Install Python packages (AI backend)
pip install -r requirements.txt

# Install Node packages (React frontend)
npm install
```

**This may take 2-3 minutes.** ☕

---

## ▶️ Step 3: Run the Application

You need **TWO terminal windows**:

### Terminal 1: Flask Backend (AI Server)

```bash
python app.py
```

**Wait for this message:**

```
✅ Flask starting. OpenAI key: Set | Multilingual: True
✅ Multilingual support initialized
 * Running on http://0.0.0.0:5002
```

✅ **Keep this terminal running!**

### Terminal 2: React Frontend (Web Interface)

```bash
npm start
```

**Your browser will automatically open to:**

```
http://localhost:3000
```

✅ **Keep this terminal running too!**

---

## 🎉 Step 4: Start Ordering!

### First Time Setup (In Browser):

1. **Grant Microphone Permission** when prompted
2. **Select Your Language** (click the 🌐 globe icon)
3. **Click the Microphone button** 🎤 or start typing

### Try These Commands:

**English:**

- "I want two pizzas"
- "Add a burger with fries"
- "What's my total?"

**Hindi (हिन्दी):**

- "मुझे दो पिज़्ज़ा चाहिए"
- "बर्गर और फ्राइज़ जोड़ें"

**Telugu (తెలుగు):**

- "నాకు రెండు పిజ్జాలు కావాలి"

### Voice Controls:

- **🎤 Red Mic** = Listening
- **🎤 Gray Mic** = Not listening
- **🔊 Speaker Icon** = Mute/unmute voice
- **🌐 Globe Icon** = Change language

---

## ✅ Verify Everything Works

### Check Backend:

Open a new terminal and run:

```bash
curl http://localhost:5002/api/health
```

Should return: `{"success": true, "status": "healthy", ...}`

### Check Frontend:

Browser should show the Neo-Bistro interface at `http://localhost:3000`

### Check Languages:

Click the globe icon 🌐 - you should see all 10 languages!

---

## ❌ Troubleshooting Quick Fixes

### "ModuleNotFoundError" (Python)

```bash
pip install -r requirements.txt --upgrade
```

### "Cannot find module" (Node)

```bash
rm -rf node_modules package-lock.json
npm install
```

### "Port 5002 already in use"

**Mac/Linux:**

```bash
lsof -ti:5002 | xargs kill -9
```

**Windows:**

```cmd
netstat -ano | findstr :5002
taskkill /PID <PID> /F
```

### "Microphone not working"

1. Check browser permissions (click lock icon in address bar)
2. Allow microphone access
3. Refresh the page

### "OpenAI API Error"

- Check `.env` file exists
- Verify API key is correct (no spaces, no quotes)
- Restart Flask backend

---

## 📖 Need More Help?

### Detailed Guides:

- 📘 **Complete Setup**: [SETUP_GUIDE.md](SETUP_GUIDE.md)
- 🧪 **Testing**: [TESTING_GUIDE.md](TESTING_GUIDE.md)
- 🔧 **.env Help**: [MANUAL_ENV_SETUP.md](MANUAL_ENV_SETUP.md)
- 📊 **Full Summary**: [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)

### Quick Reference:

```bash
# Check if services are running
curl http://localhost:5002/api/health    # Backend
curl http://localhost:3000                # Frontend

# Stop services
Ctrl+C in both terminals

# Restart
python app.py      # Terminal 1
npm start          # Terminal 2
```

---

## 🎯 What You Can Do Now

### Features Available:

- ✅ Order in 10 different languages
- ✅ Voice or text input
- ✅ Real-time translation
- ✅ AI-powered conversations
- ✅ Cart management
- ✅ Checkout simulation
- ✅ 3 beautiful themes

### Example Workflow:

1. Select your language (e.g., Hindi)
2. Say: "मुझे दो पिज़्ज़ा और एक ड्रिंक चाहिए"
3. AI responds in Hindi
4. Items added to cart
5. Say: "चेकआउट" to proceed
6. Complete order!

---

## 🚀 Next Steps

1. **Try all languages** - Test the translation quality
2. **Test voice recognition** - Speak clearly in your language
3. **Customize products** - Edit `src/App.jsx` to add items
4. **Enable MongoDB** - When ready, set `MONGODB_ENABLED=true`
5. **Deploy** - Host on Heroku, AWS, or Vercel

---

## ✨ System Features at a Glance

| Feature         | Status              |
| --------------- | ------------------- |
| 10 Languages    | ✅ Working          |
| Voice Input     | ✅ Working          |
| Voice Output    | ✅ Working          |
| Translation     | ✅ Working          |
| AI Chatbot      | ✅ Working          |
| Cart Management | ✅ Working          |
| Checkout        | ✅ Working          |
| MongoDB         | ⏳ Ready (disabled) |
| Payment Gateway | ⏳ Simulated        |

---

## 🎊 You're All Set!

Your multilingual voice ordering system is **LIVE**!

**Start ordering in your language now! 🗣️🍕🎉**

---

**Questions? Check:** [SETUP_GUIDE.md](SETUP_GUIDE.md) or [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)

**Last Updated:** October 2025  
**Version:** 2.0 - Multilingual Edition
