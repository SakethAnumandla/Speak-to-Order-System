"""
Multilingual Language Support Module
=====================================
Provides translation, language detection, and text-to-speech support
for Indian and international languages.

Supported Languages:
- English (en)
- Hindi (hi)
- Telugu (te)
- Tamil (ta)
- Kannada (kn)
- Malayalam (ml)
- Bengali (bn)
- Gujarati (gu)
- Marathi (mr)
- Punjabi (pa)
"""

import os
from typing import Optional, Dict, Any, List
from deep_translator import GoogleTranslator
from langdetect import detect, LangDetectException
from dotenv import load_dotenv

load_dotenv()

# Language configuration
ENABLE_TRANSLATION = os.getenv("ENABLE_TRANSLATION", "true").lower() in {"1", "true", "yes"}
DEFAULT_LANGUAGE = os.getenv("DEFAULT_LANGUAGE", "en")

# Supported languages with full names
SUPPORTED_LANGUAGES = {
    "en": {"name": "English", "native": "English"},
    "hi": {"name": "Hindi", "native": "हिन्दी"},
    "te": {"name": "Telugu", "native": "తెలుగు"},
    "ta": {"name": "Tamil", "native": "தமிழ்"},
    "kn": {"name": "Kannada", "native": "ಕನ್ನಡ"},
    "ml": {"name": "Malayalam", "native": "മലയാളം"},
    "bn": {"name": "Bengali", "native": "বাংলা"},
    "gu": {"name": "Gujarati", "native": "ગુજરાતી"},
    "mr": {"name": "Marathi", "native": "मराठी"},
    "pa": {"name": "Punjabi", "native": "ਪੰਜਾਬੀ"},
}

# Common greetings in different languages
GREETINGS = {
    "en": ["hello", "hi", "hey", "good morning", "good evening"],
    "hi": ["नमस्ते", "हेलो", "हाय"],
    "te": ["నమస్కారం", "హలో"],
    "ta": ["வணக்கம்", "ஹலோ"],
    "kn": ["ನಮಸ್ಕಾರ", "ಹಲೋ"],
    "ml": ["നമസ്കാരം", "ഹലോ"],
    "bn": ["নমস্কার", "হ্যালো"],
    "gu": ["નમસ્તે", "હેલો"],
    "mr": ["नमस्कार", "हॅलो"],
    "pa": ["ਸਤ ਸ੍ਰੀ ਅਕਾਲ", "ਹੈਲੋ"],
}

# Food/order related common terms in different languages
FOOD_TERMS = {
    "en": {
        "pizza": ["pizza"],
        "burger": ["burger"],
        "fries": ["fries", "french fries", "chips"],
        "drink": ["drink", "beverage", "cold drink"],
        "order": ["order"],
        "menu": ["menu"],
        "total": ["total", "bill"],
    },
    "hi": {
        "pizza": ["पिज़्ज़ा", "पिज्जा"],
        "burger": ["बर्गर"],
        "fries": ["फ्राइज़", "फ्राइस"],
        "drink": ["ड्रिंक", "पेय"],
        "order": ["ऑर्डर", "आदेश"],
        "menu": ["मेनू", "सूची"],
        "total": ["कुल", "बिल"],
    },
}


class LanguageManager:
    """
    Manages language detection, translation, and multilingual support.
    """
    
    def __init__(self):
        self.enabled = ENABLE_TRANSLATION
        self.default_lang = DEFAULT_LANGUAGE
        self.supported_langs = list(SUPPORTED_LANGUAGES.keys())
        print(f"🌐 Language Manager initialized. Translation enabled: {self.enabled}")
        print(f"   Supported languages: {', '.join(self.supported_langs)}")
    
    def detect_language(self, text: str) -> str:
        """
        Detect the language of the given text.
        
        Args:
            text: Input text to detect language
            
        Returns:
            Language code (e.g., 'en', 'hi', 'te')
        """
        if not text or not text.strip():
            return self.default_lang
        
        try:
            detected = detect(text.strip())
            # Map to supported languages
            if detected in self.supported_langs:
                return detected
            # Default to English for unsupported languages
            return self.default_lang
        except LangDetectException:
            return self.default_lang
    
    def translate_text(self, text: str, source_lang: str = "auto", target_lang: str = "en") -> str:
        """
        Translate text from source language to target language.
        
        Args:
            text: Text to translate
            source_lang: Source language code (default: 'auto' for auto-detection)
            target_lang: Target language code
            
        Returns:
            Translated text
        """
        if not self.enabled:
            return text
        
        if not text or not text.strip():
            return text
        
        # No translation needed if source and target are same
        if source_lang == target_lang and source_lang != "auto":
            return text
        
        try:
            translator = GoogleTranslator(source=source_lang, target=target_lang)
            translated = translator.translate(text.strip())
            return translated if translated else text
        except Exception as e:
            print(f"⚠️ Translation error: {e}")
            return text
    
    def translate_to_english(self, text: str, source_lang: str = "auto") -> str:
        """
        Translate text to English (for processing by AI).
        
        Args:
            text: Text to translate
            source_lang: Source language code
            
        Returns:
            English translation
        """
        return self.translate_text(text, source_lang=source_lang, target_lang="en")
    
    def translate_from_english(self, text: str, target_lang: str) -> str:
        """
        Translate text from English to target language (for user response).
        
        Args:
            text: English text to translate
            target_lang: Target language code
            
        Returns:
            Translated text
        """
        if target_lang == "en":
            return text
        return self.translate_text(text, source_lang="en", target_lang=target_lang)
    
    def is_supported_language(self, lang_code: str) -> bool:
        """
        Check if a language is supported.
        
        Args:
            lang_code: Language code to check
            
        Returns:
            True if supported, False otherwise
        """
        return lang_code in self.supported_langs
    
    def get_language_info(self, lang_code: str) -> Optional[Dict[str, str]]:
        """
        Get information about a language.
        
        Args:
            lang_code: Language code
            
        Returns:
            Dictionary with language name and native name
        """
        return SUPPORTED_LANGUAGES.get(lang_code)
    
    def get_all_languages(self) -> Dict[str, Dict[str, str]]:
        """
        Get all supported languages with their info.
        
        Returns:
            Dictionary of language codes to language info
        """
        return SUPPORTED_LANGUAGES
    
    def detect_and_translate_to_english(self, text: str) -> tuple[str, str]:
        """
        Detect language and translate to English in one step.
        
        Args:
            text: Input text
            
        Returns:
            Tuple of (detected_language, english_translation)
        """
        detected_lang = self.detect_language(text)
        
        if detected_lang == "en":
            return detected_lang, text
        
        english_text = self.translate_to_english(text, source_lang=detected_lang)
        return detected_lang, english_text
    
    def process_user_input(self, text: str, user_lang: Optional[str] = None) -> Dict[str, Any]:
        """
        Process user input: detect language and translate to English for AI processing.
        
        Args:
            text: User input text
            user_lang: Known user language (optional)
            
        Returns:
            Dictionary with original text, detected language, and English translation
        """
        if not text or not text.strip():
            return {
                "original": text,
                "language": self.default_lang,
                "english": text,
                "needs_translation": False
            }
        
        # If user language is known and not English, translate
        if user_lang and user_lang != "en":
            english_text = self.translate_to_english(text, source_lang=user_lang)
            return {
                "original": text,
                "language": user_lang,
                "english": english_text,
                "needs_translation": True
            }
        
        # Auto-detect and translate
        detected_lang, english_text = self.detect_and_translate_to_english(text)
        
        return {
            "original": text,
            "language": detected_lang,
            "english": english_text,
            "needs_translation": detected_lang != "en"
        }
    
    def process_ai_response(self, english_text: str, target_lang: str) -> Dict[str, Any]:
        """
        Process AI response: translate from English to user's language.
        
        Args:
            english_text: AI response in English
            target_lang: User's target language
            
        Returns:
            Dictionary with English and translated text
        """
        if not target_lang or target_lang == "en":
            return {
                "english": english_text,
                "translated": english_text,
                "language": "en",
                "was_translated": False
            }
        
        translated_text = self.translate_from_english(english_text, target_lang)
        
        return {
            "english": english_text,
            "translated": translated_text,
            "language": target_lang,
            "was_translated": True
        }
    
    def get_greeting(self, lang_code: str = "en") -> str:
        """
        Get a greeting in the specified language.
        
        Args:
            lang_code: Language code
            
        Returns:
            Greeting text
        """
        greetings = {
            "en": "Hello! How can I help you today?",
            "hi": "नमस्ते! आज मैं आपकी कैसे मदद कर सकता हूं?",
            "te": "నమస్కారం! నేను మీకు ఎలా సహాయం చేయగలను?",
            "ta": "வணக்கம்! இன்று நான் உங்களுக்கு எப்படி உதவ முடியும்?",
            "kn": "ನಮಸ್ಕಾರ! ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಬಹುದು?",
            "ml": "നമസ്കാരം! ഞാൻ നിങ്ങളെ എങ്ങനെ സഹായിക്കും?",
            "bn": "নমস্কার! আমি কীভাবে আপনাকে সাহায্য করতে পারি?",
            "gu": "નમસ્તે! હું તમને કેવી રીતે મદદ કરી શકું?",
            "mr": "नमस्कार! मी तुम्हाला कशी मदत करू शकतो?",
            "pa": "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ ਤੁਹਾਡੀ ਕਿਵੇਂ ਮਦਦ ਕਰ ਸਕਦਾ ਹਾਂ?",
        }
        return greetings.get(lang_code, greetings["en"])


# Singleton instance
_language_manager = None


def get_language_manager() -> LanguageManager:
    """
    Get or create LanguageManager instance.
    
    Returns:
        LanguageManager instance
    """
    global _language_manager
    if _language_manager is None:
        _language_manager = LanguageManager()
    return _language_manager


if __name__ == "__main__":
    # Test the language manager
    lm = get_language_manager()
    
    # Test detection
    test_texts = {
        "Hello, I want to order a pizza": "en",
        "नमस्ते, मुझे पिज़्ज़ा चाहिए": "hi",
        "నాకు పిజ్జా కావాలి": "te",
    }
    
    print("\n🧪 Testing Language Detection:")
    for text, expected_lang in test_texts.items():
        detected = lm.detect_language(text)
        print(f"  Text: {text}")
        print(f"  Expected: {expected_lang}, Detected: {detected}\n")
    
    # Test translation
    print("🧪 Testing Translation:")
    hindi_text = "मुझे दो पिज़्ज़ा चाहिए"
    english = lm.translate_to_english(hindi_text, source_lang="hi")
    print(f"  Hindi: {hindi_text}")
    print(f"  English: {english}\n")
    
    # Test greetings
    print("🧪 Testing Greetings:")
    for lang_code in ["en", "hi", "te", "ta"]:
        greeting = lm.get_greeting(lang_code)
        lang_info = lm.get_language_info(lang_code)
        print(f"  {lang_info['name']}: {greeting}")

