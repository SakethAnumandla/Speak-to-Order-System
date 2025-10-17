"""
Multilingual Speech Recognition Module using OpenAI Whisper
===========================================================
Provides speech-to-text conversion for Indian and international languages.
"""

import os
import tempfile
from typing import Optional, Dict, Any
from dotenv import load_dotenv
import openai

load_dotenv()

# Configuration
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
ENABLE_WHISPER = os.getenv("ENABLE_WHISPER", "true").lower() in {"1", "true", "yes"}
DEFAULT_LANGUAGE = os.getenv("DEFAULT_LANGUAGE", "en")

# Whisper model configuration
WHISPER_MODEL = "whisper-1"  # OpenAI's Whisper model via API

# Language codes that Whisper supports
WHISPER_SUPPORTED_LANGUAGES = {
    "en": "english",
    "hi": "hindi",
    "te": "telugu",
    "ta": "tamil",
    "kn": "kannada",
    "ml": "malayalam",
    "bn": "bengali",
    "gu": "gujarati",
    "mr": "marathi",
    "pa": "punjabi",
    "ur": "urdu",
}


class SpeechRecognizer:
    """
    Handles speech-to-text conversion using OpenAI Whisper.
    """
    
    def __init__(self):
        self.enabled = ENABLE_WHISPER and bool(OPENAI_API_KEY)
        self.api_key = OPENAI_API_KEY
        self.default_language = DEFAULT_LANGUAGE
        
        if self.api_key:
            openai.api_key = self.api_key
        
        if self.enabled:
            print(f"🎤 Speech Recognizer initialized with Whisper")
            print(f"   Supported languages: {len(WHISPER_SUPPORTED_LANGUAGES)}")
        else:
            print(f"⚠️ Speech Recognizer disabled (missing API key or disabled in config)")
    
    def transcribe_audio(
        self,
        audio_file_path: str,
        language: Optional[str] = None,
        prompt: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Transcribe audio file to text using Whisper.
        
        Args:
            audio_file_path: Path to audio file (mp3, mp4, wav, webm, etc.)
            language: Language code for better accuracy (optional, auto-detects if None)
            prompt: Optional prompt to guide transcription
            
        Returns:
            Dictionary with transcription results
        """
        if not self.enabled:
            return {
                "success": False,
                "error": "Speech recognition is disabled",
                "text": "",
                "language": None
            }
        
        if not os.path.exists(audio_file_path):
            return {
                "success": False,
                "error": f"Audio file not found: {audio_file_path}",
                "text": "",
                "language": None
            }
        
        try:
            with open(audio_file_path, "rb") as audio_file:
                # Prepare transcription parameters
                transcribe_params = {
                    "model": WHISPER_MODEL,
                    "file": audio_file,
                }
                
                # Add language if specified
                if language and language in WHISPER_SUPPORTED_LANGUAGES:
                    transcribe_params["language"] = WHISPER_SUPPORTED_LANGUAGES[language]
                
                # Add prompt if specified (helps with context)
                if prompt:
                    transcribe_params["prompt"] = prompt
                
                # Call Whisper API
                response = openai.Audio.transcribe(**transcribe_params)
                
                return {
                    "success": True,
                    "text": response.get("text", "").strip(),
                    "language": response.get("language", language or "en"),
                    "error": None
                }
        
        except Exception as e:
            error_msg = str(e)
            print(f"❌ Transcription error: {error_msg}")
            return {
                "success": False,
                "error": error_msg,
                "text": "",
                "language": None
            }
    
    def transcribe_audio_bytes(
        self,
        audio_bytes: bytes,
        filename: str = "audio.wav",
        language: Optional[str] = None,
        prompt: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Transcribe audio from bytes using Whisper.
        
        Args:
            audio_bytes: Audio data as bytes
            filename: Filename for the temporary audio file
            language: Language code for better accuracy
            prompt: Optional prompt to guide transcription
            
        Returns:
            Dictionary with transcription results
        """
        if not self.enabled:
            return {
                "success": False,
                "error": "Speech recognition is disabled",
                "text": "",
                "language": None
            }
        
        # Create temporary file
        with tempfile.NamedTemporaryFile(delete=False, suffix=os.path.splitext(filename)[1]) as temp_file:
            temp_file.write(audio_bytes)
            temp_file_path = temp_file.name
        
        try:
            # Transcribe using the temporary file
            result = self.transcribe_audio(temp_file_path, language, prompt)
            return result
        finally:
            # Clean up temporary file
            try:
                os.unlink(temp_file_path)
            except Exception:
                pass
    
    def is_language_supported(self, language_code: str) -> bool:
        """
        Check if a language is supported by Whisper.
        
        Args:
            language_code: Language code to check
            
        Returns:
            True if supported, False otherwise
        """
        return language_code in WHISPER_SUPPORTED_LANGUAGES
    
    def get_supported_languages(self) -> Dict[str, str]:
        """
        Get all supported languages.
        
        Returns:
            Dictionary of language codes to language names
        """
        return WHISPER_SUPPORTED_LANGUAGES.copy()


class BrowserSpeechRecognizer:
    """
    Fallback for browser-based speech recognition (Web Speech API).
    This is used when Whisper is not available or for real-time recognition.
    """
    
    def __init__(self):
        print("🎤 Browser Speech Recognizer (Web Speech API fallback)")
        print("   Note: This runs in the browser, not the backend")
    
    @staticmethod
    def get_browser_config(language: str = "en") -> Dict[str, Any]:
        """
        Get configuration for browser-based speech recognition.
        
        Args:
            language: Language code
            
        Returns:
            Configuration dictionary for frontend
        """
        # Map language codes to browser-compatible locale codes
        language_map = {
            "en": "en-IN",  # English (India)
            "hi": "hi-IN",  # Hindi (India)
            "te": "te-IN",  # Telugu (India)
            "ta": "ta-IN",  # Tamil (India)
            "kn": "kn-IN",  # Kannada (India)
            "ml": "ml-IN",  # Malayalam (India)
            "bn": "bn-IN",  # Bengali (India)
            "gu": "gu-IN",  # Gujarati (India)
            "mr": "mr-IN",  # Marathi (India)
            "pa": "pa-IN",  # Punjabi (India)
        }
        
        return {
            "lang": language_map.get(language, "en-IN"),
            "continuous": True,
            "interimResults": False,
            "maxAlternatives": 1
        }


# Singleton instances
_speech_recognizer = None
_browser_recognizer = None


def get_speech_recognizer() -> SpeechRecognizer:
    """
    Get or create SpeechRecognizer instance.
    
    Returns:
        SpeechRecognizer instance
    """
    global _speech_recognizer
    if _speech_recognizer is None:
        _speech_recognizer = SpeechRecognizer()
    return _speech_recognizer


def get_browser_recognizer() -> BrowserSpeechRecognizer:
    """
    Get or create BrowserSpeechRecognizer instance.
    
    Returns:
        BrowserSpeechRecognizer instance
    """
    global _browser_recognizer
    if _browser_recognizer is None:
        _browser_recognizer = BrowserSpeechRecognizer()
    return _browser_recognizer


if __name__ == "__main__":
    # Test the speech recognizer
    recognizer = get_speech_recognizer()
    
    print("\n🧪 Speech Recognizer Status:")
    print(f"  Enabled: {recognizer.enabled}")
    print(f"  Default Language: {recognizer.default_language}")
    print(f"  API Key Set: {'Yes' if recognizer.api_key else 'No'}")
    
    print("\n🧪 Supported Languages:")
    for code, name in recognizer.get_supported_languages().items():
        print(f"  {code}: {name}")
    
    print("\n🧪 Browser Speech Recognition Config (examples):")
    browser = get_browser_recognizer()
    for lang in ["en", "hi", "te", "ta"]:
        config = browser.get_browser_config(lang)
        print(f"  {lang}: {config['lang']}")

