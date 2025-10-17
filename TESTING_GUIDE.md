# Testing Guide - Voice-to-Order Multilingual System

## 🧪 Complete Testing Checklist

### Pre-Testing Setup

1. **Ensure all services are running:**

   ```bash
   # Terminal 1 - Flask Backend
   python app.py
   # Should show: "Running on http://0.0.0.0:5002"

   # Terminal 2 - React Frontend
   npm start
   # Should open http://localhost:3000
   ```

2. **Verify API health:**
   ```bash
   curl http://localhost:5002/api/health
   # Should return: {"success": true, "status": "healthy", ...}
   ```

---

## 1. Backend API Testing

### Test Language Endpoints

**Get Supported Languages:**

```bash
curl http://localhost:5002/api/languages
```

Expected: List of 10 languages (en, hi, te, ta, kn, ml, bn, gu, mr, pa)

**Detect Language:**

```bash
curl -X POST http://localhost:5002/api/languages/detect \
  -H "Content-Type: application/json" \
  -d '{"text": "नमस्ते, मुझे पिज़्ज़ा चाहिए"}'
```

Expected: `{"success": true, "language": "hi", ...}`

**Translate Text:**

```bash
curl -X POST http://localhost:5002/api/translate \
  -H "Content-Type: application/json" \
  -d '{
    "text": "I want pizza",
    "source_lang": "en",
    "target_lang": "hi"
  }'
```

Expected: Translation to Hindi

**Voice Order Processing:**

```bash
curl -X POST http://localhost:5002/api/voice-order \
  -H "Content-Type: application/json" \
  -H "X-User-Id: test_user_1" \
  -H "X-User-Language: en" \
  -d '{
    "message": "I want two pizzas and a cold drink",
    "language": "en"
  }'
```

Expected: Order processed successfully with items array

---

## 2. Frontend Testing

### Browser Console Tests

Open browser console (F12) and run:

```javascript
// Test 1: Check if language manager is available
axios
  .get("http://localhost:5002/api/languages")
  .then((r) => console.log("✅ Languages:", r.data))
  .catch((e) => console.error("❌ Error:", e));

// Test 2: Test translation
axios
  .post("http://localhost:5002/api/translate", {
    text: "Hello, I want to order",
    source_lang: "en",
    target_lang: "hi",
  })
  .then((r) => console.log("✅ Translation:", r.data))
  .catch((e) => console.error("❌ Error:", e));

// Test 3: Test voice order
axios
  .post(
    "http://localhost:5002/api/voice-order",
    {
      message: "Add one pizza",
      language: "en",
    },
    {
      headers: {
        "X-User-Id": "test_user",
        "X-User-Language": "en",
      },
    }
  )
  .then((r) => console.log("✅ Order:", r.data))
  .catch((e) => console.error("❌ Error:", e));
```

---

## 3. Language-Specific Testing

### Test Each Supported Language

#### English (en)

```
Voice: "I want two pizzas"
Expected: 2 pizzas added to cart
Response: In English
```

#### Hindi (हिन्दी)

```
Voice: "मुझे दो पिज़्ज़ा चाहिए"
Text: Same as above
Expected: 2 pizzas added, response in Hindi
```

#### Telugu (తెలుగు)

```
Voice: "నాకు రెండు పిజ్జాలు కావాలి"
Text: Same as above
Expected: 2 pizzas added, response in Telugu
```

#### Tamil (தமிழ்)

```
Voice: "எனக்கு இரண்டு பீட்சாக்கள் வேண்டும்"
Text: Same as above
Expected: 2 pizzas added, response in Tamil
```

#### Kannada (ಕನ್ನಡ)

```
Voice: "ನನಗೆ ಎರಡು ಪಿಜ್ಜಾಗಳು ಬೇಕು"
Text: Same as above
Expected: 2 pizzas added, response in Kannada
```

#### Malayalam (മലയാളം)

```
Voice: "എനിക്ക് രണ്ട് പിസ്സ വേണം"
Text: Same as above
Expected: 2 pizzas added, response in Malayalam
```

#### Bengali (বাংলা)

```
Voice: "আমি দুটি পিৎজা চাই"
Text: Same as above
Expected: 2 pizzas added, response in Bengali
```

#### Gujarati (ગુજરાતી)

```
Voice: "મને બે પિઝા જોઈએ છે"
Text: Same as above
Expected: 2 pizzas added, response in Gujarati
```

#### Marathi (मराठी)

```
Voice: "मला दोन पिझ्झा हवे आहेत"
Text: Same as above
Expected: 2 pizzas added, response in Marathi
```

#### Punjabi (ਪੰਜਾਬੀ)

```
Voice: "ਮੈਨੂੰ ਦੋ ਪੀਜ਼ਾ ਚਾਹੀਦੇ ਹਨ"
Text: Same as above
Expected: 2 pizzas added, response in Punjabi
```

---

## 4. Voice Recognition Testing

### Test Voice Input

1. **Select Language:**

   - Click globe icon
   - Choose a language
   - Verify language indicator updates

2. **Test Microphone:**

   - Click microphone button
   - Browser should request permission
   - Grant microphone access
   - Microphone icon should turn red (listening)

3. **Speak Order:**

   - Say: "I want one pizza"
   - Verify transcription appears
   - Verify item added to cart
   - Verify AI responds with voice

4. **Test Different Languages:**
   - Switch language to Hindi
   - Say: "मुझे बर्गर चाहिए"
   - Verify correct recognition
   - Verify response in Hindi

### Test Text-to-Speech

1. **Verify Voice Output:**

   - Enable voice output
   - Place an order
   - Verify AI speaks response
   - Check if response is in selected language

2. **Test Voice Mute:**
   - Click speaker icon to mute
   - Place order
   - Verify text response but no voice
   - Unmute and test again

---

## 5. Cart and Checkout Testing

### Cart Operations

1. **Add Items:**

   - Voice: "Add two pizzas"
   - Manual: Click product card
   - Verify cart updates

2. **Update Quantity:**

   - Click +/- buttons
   - Verify quantity changes
   - Verify total updates

3. **Remove Items:**

   - Click trash icon
   - Verify item removed
   - Verify total updates

4. **Clear Cart:**
   - Click "Clear Cart"
   - Confirm action
   - Verify cart empty

### Checkout Process

1. **Open Checkout:**

   - Voice: "Checkout"
   - Button: Click "Checkout"
   - Verify modal opens

2. **Fill Address:**

   - Enter all fields
   - Verify validation

3. **Verify Pricing:**

   - Check subtotal
   - Check tax
   - Check delivery fee
   - Check total

4. **Complete Order:**
   - Click "Confirm Order"
   - Verify success message
   - Verify cart cleared

---

## 6. Error Handling Testing

### Network Errors

1. **Backend Down:**

   ```bash
   # Stop Flask (Ctrl+C in terminal)
   # Try to place order in frontend
   ```

   Expected: Error message displayed

2. **Invalid API Key:**
   ```bash
   # Edit .env: OPENAI_API_KEY=invalid
   # Restart Flask
   # Try to order
   ```
   Expected: Fallback to rule engine

### Voice Errors

1. **Microphone Denied:**

   - Deny microphone permission
   - Try voice input
   - Verify error message

2. **Unsupported Browser:**

   - Test in Firefox
   - Verify fallback to text input

3. **Background Noise:**
   - Speak with background noise
   - Verify recognition accuracy

---

## 7. Performance Testing

### Load Testing

1. **Multiple Orders:**

   - Place 10 orders quickly
   - Verify all processed correctly
   - Check for memory leaks

2. **Language Switching:**

   - Switch between all 10 languages
   - Verify no errors
   - Check translation speed

3. **Large Cart:**
   - Add 20+ items
   - Verify cart renders correctly
   - Check checkout performance

---

## 8. Browser Compatibility

### Recommended: Chrome/Edge

- ✅ Full voice support
- ✅ All features work
- ✅ Best performance

### Firefox

- ⚠️ Limited voice support
- ✅ Text input works
- ✅ Translation works

### Safari

- ✅ Voice works (iOS/macOS)
- ✅ All features work
- ⚠️ May need permissions

### Mobile Browsers

- ✅ Chrome (Android)
- ✅ Safari (iOS)
- ⚠️ Layout responsive

---

## 9. Integration Testing

### Full User Flow

1. **Start:**

   - Open app
   - See welcome screen
   - Select language

2. **Browse:**

   - View products
   - Read descriptions
   - Check prices

3. **Order (Voice):**

   - Click microphone
   - Say order in selected language
   - Verify cart updates

4. **Order (Text):**

   - Type order
   - Verify cart updates
   - Verify response in language

5. **Modify:**

   - Change quantities
   - Remove items
   - Add more items

6. **Checkout:**

   - Review cart
   - Enter address
   - Confirm order

7. **Complete:**
   - Verify success
   - Check order number
   - Verify cart cleared

---

## 10. Regression Testing

After any changes, run these quick tests:

```bash
# Backend health
curl http://localhost:5002/api/health

# Languages available
curl http://localhost:5002/api/languages

# Simple order (English)
curl -X POST http://localhost:5002/api/voice-order \
  -H "Content-Type: application/json" \
  -H "X-User-Id: test" \
  -H "X-User-Language: en" \
  -d '{"message": "one pizza", "language": "en"}'

# Translation test
curl -X POST http://localhost:5002/api/translate \
  -H "Content-Type: application/json" \
  -d '{"text": "pizza", "target_lang": "hi"}'
```

---

## 11. Known Issues & Limitations

### Translation

- May not be 100% accurate for all languages
- Slang or colloquialisms may not translate well
- First translation may be slower

### Voice Recognition

- Works best in quiet environment
- May not recognize heavy accents
- Browser-dependent accuracy

### MongoDB

- **Not connected yet** - using JSON files
- Enable when ready: `MONGODB_ENABLED=true`

---

## 12. Testing Checklist Summary

- [ ] Backend health check passes
- [ ] All 10 languages load correctly
- [ ] Language detection works
- [ ] Translation works (en ↔ all languages)
- [ ] Voice order processing works
- [ ] Voice recognition works (all languages)
- [ ] Text-to-speech works (all languages)
- [ ] Cart operations work (add/update/remove)
- [ ] Checkout process works
- [ ] Error handling works
- [ ] Frontend renders correctly
- [ ] Language selector works
- [ ] Voice mute toggle works
- [ ] Themes work (Modern, Neon, Dark)
- [ ] Mobile responsive
- [ ] Browser compatibility verified

---

## 13. Reporting Issues

If you find bugs, note:

1. **What you did** (steps to reproduce)
2. **What happened** (actual behavior)
3. **What should happen** (expected behavior)
4. **Browser & OS**
5. **Language selected**
6. **Console errors** (F12 → Console)

---

## 14. Success Criteria

The system is ready when:

- ✅ All backend endpoints return 200 OK
- ✅ All 10 languages work for voice and text
- ✅ Translation accuracy is acceptable
- ✅ Voice recognition works in Chrome/Edge
- ✅ Orders process correctly
- ✅ Cart and checkout work smoothly
- ✅ No critical console errors
- ✅ Documentation is complete

---

**Last Updated:** October 2025  
**Testing Version:** 2.0 (Multilingual Edition)

For setup instructions, see [SETUP_GUIDE.md](SETUP_GUIDE.md)
