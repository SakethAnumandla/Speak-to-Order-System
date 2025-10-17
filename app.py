# app.py
from flask import Flask, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv
import os
import re
import traceback
import json
from datetime import datetime
import requests

# Load environment variables first
load_dotenv()

# --- Planner (class-based) + helpers ---
from agent.planner import (
    Planner,
    PlannerConfig,
    tighten_reply,
    cleanup_text,
    ToolResult,
)

# --- Language and Speech Support ---
try:
    from backend.language_support import get_language_manager
    from backend.speech_recognition import get_speech_recognizer, get_browser_recognizer
    from backend.mongodb_config import get_mongodb_instance
    MULTILINGUAL_SUPPORT = True
except ImportError as e:
    print(f"⚠️ Multilingual support not available: {e}")
    MULTILINGUAL_SUPPORT = False
    get_language_manager = None
    get_speech_recognizer = None
    get_browser_recognizer = None
    get_mongodb_instance = None

# LangChain (optional, for health check only)
try:
    from langchain_openai import ChatOpenAI
    from langchain_core.messages import HumanMessage
except Exception:
    ChatOpenAI = None
    HumanMessage = None  # type: ignore
# -------------------- Env & Config --------------------
OPENAI_KEY = os.getenv("OPENAI_API_KEY", "").strip()
AGENT_MODEL = os.getenv("AGENT_MODEL", "gpt-4o-mini")
AGENT_TEMP = float(os.getenv("AGENT_TEMP", "0.3"))
RULE_ENGINE_ONLY = os.getenv("RULE_ENGINE_ONLY", "false").lower() in {"1", "true", "yes"}
# Tooling: your Node API base (products/cart/orders)
AGENT_NODE_BASE = os.getenv("AGENT_NODE_BASE", "http://localhost:3001").rstrip("/")
# Flask port (keeping your current default 5002 so it matches your frontend wiring)
PORT = int(os.getenv("AGENT_FLASK_PORT", "5002"))
# Files for persistence (compatible with your current app)
CHAT_HISTORY_FILE = os.getenv("CHAT_HISTORY_FILE", "chat_history.json")
USER_CONTEXT_FILE = os.getenv("USER_CONTEXT_FILE", "user_context.json")
# History trimming (to avoid unbounded growth)
MAX_HISTORY_TURNS = int(os.getenv("MAX_HISTORY_TURNS", "40"))
print(
    f"✅ Flask starting. OpenAI key: {'Set' if OPENAI_KEY else 'Not set'}"
    f" | Rule-engine only: {RULE_ENGINE_ONLY}"
    f" | Node base: {AGENT_NODE_BASE}"
    f" | Multilingual: {MULTILINGUAL_SUPPORT}"
)

# Initialize language and speech support
language_manager = None
speech_recognizer = None
browser_recognizer = None
mongodb_instance = None

if MULTILINGUAL_SUPPORT:
    try:
        language_manager = get_language_manager()
        speech_recognizer = get_speech_recognizer()
        browser_recognizer = get_browser_recognizer()
        mongodb_instance = get_mongodb_instance()
        print("✅ Multilingual support initialized")
    except Exception as e:
        print(f"⚠️ Failed to initialize multilingual support: {e}")
        MULTILINGUAL_SUPPORT = False
# -------------------- Flask --------------------
app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": ["*"]}})
# -------------------- Utilities --------------------
def load_json_file(path, default):
    if os.path.exists(path):
        try:
            with open(path, 'r', encoding="utf-8") as f:
                return json.load(f)
        except Exception as e:
            print(f"Error loading {path}: {e}")
    return default
def save_json_file(path, data):
    try:
        with open(path, 'w', encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"Error saving {path}: {e}")
CHAT_HISTORY = load_json_file(CHAT_HISTORY_FILE, {})
USER_CONTEXT = load_json_file(USER_CONTEXT_FILE, {})
# -------------------- Health LLM (optional) --------------------
health_llm = None
if OPENAI_KEY and not RULE_ENGINE_ONLY and ChatOpenAI is not None:
    try:
        # newer langchain_openai uses `model=`
        health_llm = ChatOpenAI(temperature=0.2, model=AGENT_MODEL)
        print("✅ OpenAI LLM initialized for health checks")
    except Exception as e:
        print(f"⚠️ Failed to init OpenAI health LLM: {e}")
        health_llm = None
else:
    if not OPENAI_KEY:
        print("ℹ️ No OPENAI_API_KEY set — running in rule-engine mode.")
    elif RULE_ENGINE_ONLY:
        print("ℹ️ RULE_ENGINE_ONLY=true — forcing rule-engine mode.")
    else:
        print("ℹ️ LangChain/OpenAI client unavailable — rule-engine mode.")
# -------------------- Tools (server-side) --------------------
def tool_get_products(params):
    try:
        q = params.get("q", "")
        r = requests.get(f"{AGENT_NODE_BASE}/api/products", params={"q": q}, timeout=8)
        r.raise_for_status()
        return ToolResult(ok=True, result={"products": r.json()})
    except Exception as e:
        return ToolResult(ok=False, error=str(e))
def tool_get_cart(params):
    try:
        session_id = params.get("session_id") or "default"
        r = requests.get(f"{AGENT_NODE_BASE}/api/cart", params={"sessionId": session_id}, timeout=8)
        r.raise_for_status()
        return ToolResult(ok=True, result=r.json())
    except Exception as e:
        return ToolResult(ok=False, error=str(e))
def tool_place_order(params):
    try:
        session_id = params.get("session_id") or "default"
        payload = {
            "sessionId": session_id,
            "paymentMethod": params.get("payment_method", "simulated"),
            "note": params.get("note", ""),
        }
        r = requests.post(f"{AGENT_NODE_BASE}/api/orders", json=payload, timeout=12)
        r.raise_for_status()
        return ToolResult(ok=True, result=r.json())
    except Exception as e:
        return ToolResult(ok=False, error=str(e))
def tool_get_order(params):
    try:
        order_id = params.get("order_id")
        if not order_id:
            return ToolResult(ok=False, error="order_id required")
        r = requests.get(f"{AGENT_NODE_BASE}/api/orders/{order_id}", timeout=8)
        r.raise_for_status()
        return ToolResult(ok=True, result=r.json())
    except Exception as e:
        return ToolResult(ok=False, error=str(e))
TOOLBOX = {
    "get_products": tool_get_products,
    "get_cart": tool_get_cart,
    "place_order": tool_place_order,
    "get_order": tool_get_order,
}
# -------------------- Planner Instance --------------------
planner = Planner(
    config=PlannerConfig(
        openai_api_key=OPENAI_KEY,
        model=AGENT_MODEL,
        temperature=AGENT_TEMP,
        persona_name="Neo",
        persona_style="friendly, conversational, concise",
    ),
    tool_names=list(TOOLBOX.keys()),
)
# -------------------- Routes --------------------
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "status": "ok",
        "message": "Neo-Bistro AI Backend is Running",
        "timestamp": datetime.now().isoformat()
    })
@app.route("/api/health", methods=["GET"])
def health_check():
    openai_status = False
    openai_error = ""
    if health_llm and HumanMessage:
        try:
            test = health_llm.invoke([HumanMessage(content="Respond with 'OK'")])
            openai_status = (getattr(test, "content", "").strip() == "OK")
        except Exception as e:
            openai_error = str(e)
            # Handle specific billing issues
            if "billing_not_active" in str(e) or "429" in str(e):
                openai_error = "Billing not active"
            print(f"OpenAI health check failed: {e}")
    
    return jsonify({
        "success": True,
        "status": "healthy",
        "timestamp": datetime.now().isoformat(),
        "openai_configured": bool(OPENAI_KEY),
        "openai_working": openai_status,
        "rule_engine_only": RULE_ENGINE_ONLY or not bool(OPENAI_KEY),
        "openai_error": openai_error if openai_error else None,
    })
@app.route("/api/user/context", methods=["GET", "PUT"])
def user_context():
    user_id = request.headers.get('X-User-Id', 'default_user')
    if request.method == "GET":
        # Default context if missing
        context = USER_CONTEXT.get(user_id, {
            "name": "",
            "preferences": {},
            "order_history": [],
            "loyalty_points": 0
        })
        return jsonify({"success": True, "context": context})
    
    data = request.get_json(force=True, silent=True) or {}
    context = data.get("context", {})
    USER_CONTEXT[user_id] = context
    save_json_file(USER_CONTEXT_FILE, USER_CONTEXT)
    return jsonify({"success": True, "message": "User context updated successfully"})
@app.route("/api/user/preferences", methods=["GET", "PUT"])
def user_preferences():
    user_id = request.headers.get('X-User-Id', 'default_user')
    if request.method == "GET":
        user_context_obj = USER_CONTEXT.get(user_id, {})
        preferences = user_context_obj.get("preferences", {})
        return jsonify({"success": True, "preferences": preferences})
    
    data = request.get_json(force=True, silent=True) or {}
    preferences = data.get("preferences", {})
    if user_id not in USER_CONTEXT:
        USER_CONTEXT[user_id] = {}
    if "preferences" not in USER_CONTEXT[user_id]:
        USER_CONTEXT[user_id]["preferences"] = {}
    USER_CONTEXT[user_id]["preferences"].update(preferences)
    save_json_file(USER_CONTEXT_FILE, USER_CONTEXT)
    return jsonify({"success": True, "message": "Preferences updated successfully"})
@app.route("/api/reset", methods=["POST"])
def reset_session():
    """
    Clears chat history for a session (does not clear user profile/context).
    """
    user_id = request.headers.get('X-User-Id', 'default_user_session')
    CHAT_HISTORY[user_id] = []
    save_json_file(CHAT_HISTORY_FILE, CHAT_HISTORY)
    return jsonify({"success": True, "message": f"Session '{user_id}' cleared."})
@app.route("/api/process", methods=["POST", "OPTIONS"])
def process():
    if request.method == "OPTIONS":
        return jsonify({"success": True})
    
    user_id = request.headers.get('X-User-Id', 'default_user_session')
    try:
        data = request.get_json(force=True, silent=True) or {}
        transcript = data.get("transcript") or data.get("message")
        if not transcript or not str(transcript).strip():
            print("ERROR: No transcript provided")
            return jsonify({
                "success": False,
                "error": "No transcript provided",
                "reply": "Didn't catch that. What would you like?"
            }), 400
        
        print(f"🎙️ Transcript from '{user_id}': {transcript}")
        current_chat_history = CHAT_HISTORY.get(user_id, [])
        
        # Load (or default) user context
        user_context_obj = USER_CONTEXT.get(user_id, {
            "name": "",
            "preferences": {},
            "order_history": [],
            "loyalty_points": 0
        })
        
        # Light cleanup to help the planner
        cleaned = cleanup_text(transcript)
        print(f"➡️ Cleaned: {cleaned}")
        
        # --- First pass: plan (may include tool_calls) ---
        plan = planner.run_planner(
            user_input=cleaned,
            chat_history=current_chat_history,
            user_context=user_context_obj,
            session_id=user_id
        )
        
        # Execute tool calls serially (simple policy)
        tool_feedback = []
        for call in plan.get("tool_calls", []):
            name = (call or {}).get("name")
            params = (call or {}).get("params") or {}
            params.setdefault("session_id", user_id)
            fn = TOOLBOX.get(name)
            if not fn:
                tool_feedback.append({"name": name, "ok": False, "error": "Unknown tool"})
                continue
            res = fn(params)
            tool_feedback.append({"name": name, "ok": res.ok, "result": res.result, "error": res.error})
        
        # --- Refinement pass with tool results (if any) ---
        final = plan
        if tool_feedback:
            final = planner.refine_with_tools(
                original_plan=plan,
                tool_feedback=tool_feedback,
                chat_history=current_chat_history,
                user_context=user_context_obj,
                session_id=user_id
            )
        
        # Get last AI reply for CTA control
        last_ai_reply = ""
        if current_chat_history:
            for entry in reversed(current_chat_history):
                if entry.get("role") == "neo":
                    last_ai_reply = entry.get("content", "")
                    break
        
        # Tighten tone one last time with last AI reply context
        reply = tighten_reply(final.get("reply", "") or plan.get("reply", ""), last_ai_reply)
        items = final.get("items") or plan.get("items") or []
        raw_items = final.get("raw_items") or plan.get("raw_items") or []
        action = final.get("action") or plan.get("action") or "none"
        meta = final.get("meta") or {}
        
        # Only add CTA if it's not a question and an action was performed
        if re.search(r"\?\s*$", reply) is None and action in ("add_to_cart","update_quantity","remove_from_cart"):
            reply = reply.strip() + " Add more?"
        
        # Append to session history (trim if needed)
        current_chat_history.append({"role": "user", "content": transcript})
        current_chat_history.append({"role": "neo", "content": reply, "raw_items": raw_items})
        if len(current_chat_history) > MAX_HISTORY_TURNS:
            current_chat_history = current_chat_history[-MAX_HISTORY_TURNS:]
        CHAT_HISTORY[user_id] = current_chat_history
        save_json_file(CHAT_HISTORY_FILE, CHAT_HISTORY)
        
        print("✅ /api/process success")
        return jsonify({
            "success": True,
            "reply": reply,
            "items": items,  # consumed by your frontend
            "action": action,  # optional extra (e.g., "checkout", "show_menu")
            "tools": tool_feedback,  # for debugging
            "meta": meta,  # includes unavailable_notes
        })
    except Exception as e:
        print(f"❌ Uncaught Exception in /process ({user_id}): {e}")
        traceback.print_exc()
        return jsonify({
            "success": False,
            "error": "An internal server error occurred.",
            "reply": "System error. Try again shortly."
        }), 500
@app.route("/api/test", methods=["GET"])
def test():
    return jsonify({
        "success": True,
        "message": "Backend is working correctly",
        "timestamp": datetime.now().isoformat()
    })

# -------------------- Multilingual Endpoints --------------------
@app.route("/api/languages", methods=["GET"])
def get_languages():
    """
    Get list of supported languages.
    """
    if not MULTILINGUAL_SUPPORT or not language_manager:
        return jsonify({
            "success": False,
            "error": "Multilingual support not available",
            "languages": {"en": {"name": "English", "native": "English"}}
        })
    
    try:
        languages = language_manager.get_all_languages()
        return jsonify({
            "success": True,
            "languages": languages,
            "default": language_manager.default_lang
        })
    except Exception as e:
        return jsonify({
            "success": False,
            "error": str(e),
            "languages": {"en": {"name": "English", "native": "English"}}
        })

@app.route("/api/languages/detect", methods=["POST"])
def detect_language():
    """
    Detect language of given text.
    """
    if not MULTILINGUAL_SUPPORT or not language_manager:
        return jsonify({
            "success": False,
            "error": "Multilingual support not available"
        })
    
    try:
        data = request.get_json(force=True, silent=True) or {}
        text = data.get("text", "").strip()
        
        if not text:
            return jsonify({
                "success": False,
                "error": "No text provided"
            }), 400
        
        detected_lang = language_manager.detect_language(text)
        lang_info = language_manager.get_language_info(detected_lang)
        
        return jsonify({
            "success": True,
            "language": detected_lang,
            "language_info": lang_info,
            "original_text": text
        })
    except Exception as e:
        print(f"❌ Language detection error: {e}")
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

@app.route("/api/translate", methods=["POST"])
def translate_text():
    """
    Translate text from one language to another.
    """
    if not MULTILINGUAL_SUPPORT or not language_manager:
        return jsonify({
            "success": False,
            "error": "Multilingual support not available"
        })
    
    try:
        data = request.get_json(force=True, silent=True) or {}
        text = data.get("text", "").strip()
        source_lang = data.get("source_lang", "auto")
        target_lang = data.get("target_lang", "en")
        
        if not text:
            return jsonify({
                "success": False,
                "error": "No text provided"
            }), 400
        
        translated = language_manager.translate_text(text, source_lang, target_lang)
        
        return jsonify({
            "success": True,
            "original_text": text,
            "translated_text": translated,
            "source_lang": source_lang,
            "target_lang": target_lang
        })
    except Exception as e:
        print(f"❌ Translation error: {e}")
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

@app.route("/api/voice-order", methods=["POST"])
def voice_order():
    """
    Process voice order with multilingual support.
    Accepts audio file or text input with language specification.
    """
    user_id = request.headers.get('X-User-Id', 'default_user_session')
    user_lang = request.headers.get('X-User-Language', 'en')
    
    try:
        # Check if it's an audio file upload or text input
        if 'audio' in request.files:
            # Audio file processing (future Whisper integration)
            if not MULTILINGUAL_SUPPORT or not speech_recognizer:
                return jsonify({
                    "success": False,
                    "error": "Speech recognition not available",
                    "reply": "Voice processing is not available. Please type your order."
                }), 400
            
            audio_file = request.files['audio']
            language = request.form.get('language', user_lang)
            
            # Save audio temporarily and transcribe
            import tempfile
            with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as temp_audio:
                audio_file.save(temp_audio.name)
                temp_path = temp_audio.name
            
            try:
                # Transcribe audio
                result = speech_recognizer.transcribe_audio(temp_path, language=language)
                
                if not result['success']:
                    return jsonify({
                        "success": False,
                        "error": result.get('error', 'Transcription failed'),
                        "reply": "Sorry, I couldn't understand the audio. Please try again."
                    }), 400
                
                transcript = result['text']
                detected_lang = result.get('language', language)
            finally:
                # Clean up temp file
                try:
                    os.unlink(temp_path)
                except Exception:
                    pass
        else:
            # Text input processing
            data = request.get_json(force=True, silent=True) or {}
            transcript = data.get("message") or data.get("transcript", "")
            detected_lang = data.get("language", user_lang)
        
        if not transcript or not transcript.strip():
            return jsonify({
                "success": False,
                "error": "No input provided",
                "reply": "Please provide your order."
            }), 400
        
        print(f"🎙️ Voice order from '{user_id}' (lang: {detected_lang}): {transcript}")
        
        # Process with language support
        if MULTILINGUAL_SUPPORT and language_manager and detected_lang != "en":
            # Translate to English for AI processing
            processed_input = language_manager.process_user_input(transcript, detected_lang)
            english_text = processed_input['english']
            print(f"➡️ Translated to English: {english_text}")
        else:
            english_text = transcript
            processed_input = {"original": transcript, "language": "en", "english": transcript}
        
        # Load chat history and user context
        current_chat_history = CHAT_HISTORY.get(user_id, [])
        user_context_obj = USER_CONTEXT.get(user_id, {
            "name": "",
            "preferences": {},
            "order_history": [],
            "loyalty_points": 0,
            "language": detected_lang
        })
        
        # Update user language preference
        user_context_obj["language"] = detected_lang
        
        # Clean up input
        cleaned = cleanup_text(english_text)
        print(f"➡️ Cleaned: {cleaned}")
        
        # Run planner
        plan = planner.run_planner(
            user_input=cleaned,
            chat_history=current_chat_history,
            user_context=user_context_obj,
            session_id=user_id
        )
        
        # Execute tool calls
        tool_feedback = []
        for call in plan.get("tool_calls", []):
            name = (call or {}).get("name")
            params = (call or {}).get("params") or {}
            params.setdefault("session_id", user_id)
            fn = TOOLBOX.get(name)
            if not fn:
                tool_feedback.append({"name": name, "ok": False, "error": "Unknown tool"})
                continue
            res = fn(params)
            tool_feedback.append({"name": name, "ok": res.ok, "result": res.result, "error": res.error})
        
        # Refinement pass with tool results
        final = plan
        if tool_feedback:
            final = planner.refine_with_tools(
                original_plan=plan,
                tool_feedback=tool_feedback,
                chat_history=current_chat_history,
                user_context=user_context_obj,
                session_id=user_id
            )
        
        # Get reply in English
        english_reply = final.get("reply", "") or plan.get("reply", "")
        
        # Translate reply back to user's language
        if MULTILINGUAL_SUPPORT and language_manager and detected_lang != "en":
            response_result = language_manager.process_ai_response(english_reply, detected_lang)
            reply = response_result['translated']
            print(f"➡️ Translated reply to {detected_lang}: {reply}")
        else:
            reply = english_reply
        
        items = final.get("items") or plan.get("items") or []
        raw_items = final.get("raw_items") or plan.get("raw_items") or []
        action = final.get("action") or plan.get("action") or "none"
        meta = final.get("meta") or {}
        
        # Update chat history
        current_chat_history.append({"role": "user", "content": transcript, "language": detected_lang})
        current_chat_history.append({"role": "neo", "content": reply, "raw_items": raw_items, "language": detected_lang})
        if len(current_chat_history) > MAX_HISTORY_TURNS:
            current_chat_history = current_chat_history[-MAX_HISTORY_TURNS:]
        CHAT_HISTORY[user_id] = current_chat_history
        save_json_file(CHAT_HISTORY_FILE, CHAT_HISTORY)
        
        # Save user context
        USER_CONTEXT[user_id] = user_context_obj
        save_json_file(USER_CONTEXT_FILE, USER_CONTEXT)
        
        print("✅ /api/voice-order success")
        return jsonify({
            "success": True,
            "reply": reply,
            "english_reply": english_reply,
            "items": items,
            "action": action,
            "tools": tool_feedback,
            "meta": meta,
            "language": detected_lang
        })
    except Exception as e:
        print(f"❌ Uncaught Exception in /voice-order ({user_id}): {e}")
        traceback.print_exc()
        
        # Error message in user's language
        error_msg = "System error. Try again shortly."
        if MULTILINGUAL_SUPPORT and language_manager and user_lang != "en":
            error_msg = language_manager.translate_from_english(error_msg, user_lang)
        
        return jsonify({
            "success": False,
            "error": "An internal server error occurred.",
            "reply": error_msg
        }), 500

@app.route("/api/speech-config", methods=["GET"])
def get_speech_config():
    """
    Get speech recognition configuration for the frontend.
    """
    language = request.args.get('language', 'en')
    
    if not MULTILINGUAL_SUPPORT or not browser_recognizer:
        return jsonify({
            "success": True,
            "config": {
                "lang": "en-IN",
                "continuous": True,
                "interimResults": False,
                "maxAlternatives": 1
            }
        })
    
    try:
        from backend.speech_recognition import BrowserSpeechRecognizer
        config = BrowserSpeechRecognizer.get_browser_config(language)
        return jsonify({
            "success": True,
            "config": config
        })
    except Exception as e:
        print(f"❌ Speech config error: {e}")
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

if __name__ == "__main__":
    print(f"Starting Flask server on port {PORT} ...")
    if not OPENAI_KEY:
        print("ℹ️ OPENAI_API_KEY not set — running with rule-engine only.")
    elif RULE_ENGINE_ONLY:
        print("ℹ️ RULE_ENGINE_ONLY=true — LLM disabled, rule-engine active.")
    app.run(port=PORT, debug=True, host='0.0.0.0')