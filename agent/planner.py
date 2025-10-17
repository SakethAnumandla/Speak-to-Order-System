# planner.py
import os
import re
import json
from dataclasses import dataclass
from typing import Any, Dict, List, Optional
from dotenv import load_dotenv
# LangChain / OpenAI (optional)
try:
    from langchain_openai import ChatOpenAI
    from langchain_core.messages import SystemMessage, HumanMessage, AIMessage
except Exception:  # make the module import-safe even if langchain isn't installed yet
    ChatOpenAI = None
    SystemMessage = HumanMessage = AIMessage = lambda *args, **kwargs: None  # type: ignore

load_dotenv()

# ------------------------------------------------------------
# Config & Feature Flags
# ------------------------------------------------------------
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
USE_OPENAI = bool(OPENAI_API_KEY) and ChatOpenAI is not None and os.getenv("RULE_ENGINE_ONLY", "false").lower() not in {"1", "true", "yes"}

# ------------------------------------------------------------
# System Prompt
# ------------------------------------------------------------
SYSTEM_TEMPLATE = """You are {persona_name}, a restaurant voice AI with a {persona_style} tone.
Keep replies extremely brief and conversational (max 10 words, 1 sentence).
Be human-like but ultra-concise. Only ask for essential information.
Return a STRICT JSON object only, with keys:
- reply: string
- action: one of ["add_to_cart","remove_from_cart","update_quantity","checkout","show_menu","show_total","smalltalk","none"]
- items: array of objects: {{ "product": string, "quantity": number, "customization": string }}
- tool_calls: array of objects: {{ "name": string, "params": object }}
- meta: object (optional)
Rules:
- Be extremely concise. Use minimal words.
- Only ask for one clarification at a time if absolutely necessary.
- Never add unnecessary questions or prompts.
- If user says "what do you have"/"menu", set action="show_menu" and tool_calls=[{{"name":"get_products","params":{{}}}}].
- If user asks for total/bill/cart, set action="show_total" and tool_calls=[{{"name":"get_cart","params":{{}}}}].
- For "checkout", set action="checkout" and tool_calls=[{{"name":"place_order","params":{{}}}}].
- For pizza variants, keep product "Custom Pizza" and include "style: …" in customization.
- For drinks, keep product "Cold Drink" and include "brand: …" and optional "size: …" in customization.
- If nothing to change, items must be [].
- Output JSON only. No markdown, no extra text, no commentary.
"""

# ------------------------------------------------------------
# Types
# ------------------------------------------------------------
@dataclass
class PlannerConfig:
    openai_api_key: str = OPENAI_API_KEY
    model: str = "gpt-4o-mini"
    temperature: float = 0.3
    persona_name: str = "Neo"
    persona_style: str = "friendly, conversational, concise"

@dataclass
class ToolResult:
    ok: bool
    result: Optional[Dict[str, Any]] = None
    error: Optional[str] = None

# ------------------------------------------------------------
# Aliases & Normalization
# ------------------------------------------------------------
ALIASES = {
    "miranda": "mirinda",
    "thumbsup": "thumbs up",
    "thums up": "thumbs up",
    "dr. pepper": "dr pepper",
    "dr pepper": "dr pepper",
    "coke": "coca-cola",
    "coca cola": "coca-cola",
    "hawai": "hawaiian",
    "hawaiin": "hawaiian",
    "hawaiian pizza": "hawaiian",
    "cheesy fries": "french fries cheesy",
    "peri peri": "peri-peri",
    "peri peri fries": "french fries peri-peri",
    "periperi": "peri-peri",
}

QUANT_PHRASES = {
    "couple": 2, "a couple": 2,
    "single": 1, "just one": 1, "one only": 1,
    "pair": 2, "few": 3,
}

def normalize_term(s: str) -> str:
    s0 = (s or "").lower().strip()
    return ALIASES.get(s0, s0)

def cleanup_text(u: str) -> str:
    """Basic ASR cleanup."""
    s = (u or "").lower()
    s = re.sub(r"\b(\d+)\s+hour(s)?\b", r"\1", s)  # "14 hour pizza" -> "14 pizza"
    for k, v in ALIASES.items():
        s = re.sub(rf"\b{k}\b", v, s)
    # "3 and pizza" -> "3 pizza"
    s = re.sub(r"\b(\d+)\s+and\s+(pizza|burger|fries|drink|drinks)\b", r"\1 \2", s)
    # Add quantity phrase normalization
    for phrase, num in QUANT_PHRASES.items():
        s = re.sub(rf"\b{re.escape(phrase)}\b", str(num), s)
    WORD_NUM = {
        "one":1,"two":2,"three":3,"four":4,"five":5,
        "six":6,"seven":7,"eight":8,"nine":9,"ten":10,
        "eleven":11,"twelve":12,"thirteen":13,"fourteen":14,"fifteen":15
    }
    s = re.sub(
        r"\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\b",
        lambda m: str(WORD_NUM[m.group(1)]),
        s,
    )
    return s.strip()

def tighten_reply(text: str, last_ai: str = "") -> str:
    t = (text or "").strip()
    if not t:
        return "Okay."
    t = re.sub(r"\b(I'?m|I am)\s+sorry,?\s*", "", t, flags=re.I)
    t = re.sub(r"\bSorry,?\s*", "", t, flags=re.I)
    t = t.replace("Please ", "").replace(" please ", " ").strip()
    # Remove all trailing prompts
    t = re.sub(r"(?:Add more\?|Want anything else\?|add more\?)\s*$", "", t, flags=re.I).strip()
    
    # Ultra-short cap ~10 words
    words = t.split()
    if len(words) > 10:
        t = " ".join(words[:10]).rstrip(",.;:") + "..."
    
    return t

# ------------------------------------------------------------
# Catalog Mapping
# ------------------------------------------------------------
PRODUCTS = {
    "custom pizza": 1,
    "chicken burger": 2,
    "french fries": 3,
    "cold drink": 4,
    # generic anchors
    "pizza": 1,
    "burger": 2,
    "fries": 3,
    "drink": 4,
    "drinks": 4,
}

PIZZA_STYLES = {"classic", "bbq", "hawaiian", "chicken", "tikka"}
DRINK_BRANDS = {"pepsi", "thumbs up", "mirinda", "jeeru", "dr pepper", "coca-cola"}
DRINK_SIZES = {"250ml", "500ml"}
TOPPING_HINTS = {"cheese","extra cheese","jalapeño","jalapeno","bacon","peri-peri","peri peri","spicy"}

# Availability settings
AVAILABLE = {
    "bacon": False,  # Bacon not available
    "peri-peri fries": False,  # Not sold
}

def map_product_name_and_customization(name_raw: str, customization_raw: str):
    if not isinstance(name_raw, str) or not name_raw.strip():
        return None, None, customization_raw
    name = normalize_term(name_raw.lower().strip())
    updated_cust = (customization_raw or "").strip()
    
    # Pizza
    if "pizza" in name or any(s in name for s in PIZZA_STYLES):
        style = next((s for s in PIZZA_STYLES if s in name), None)
        cust_bits = []
        if style:
            cust_bits.append(f"style: {style}")
        elif "pizza" in name and "style:" not in (updated_cust.lower()):
            cust_bits.append("style: classic")
        # Handle toppings
        for t in TOPPING_HINTS:
            if t in name and "cheese" in t:
                cust_bits.append("topping: extra cheese")
            elif t in name and "bacon" in t:
                cust_bits.append("topping: bacon")
        if cust_bits:
            updated_cust = (updated_cust + (", " if updated_cust else "") + ", ".join(sorted(set(cust_bits)))).strip(", ")
        return "Custom Pizza", 1, updated_cust
    
    # Drinks
    if any(b in name for b in (list(DRINK_BRANDS) + ["cola", "coke"])) or "drink" in name or "soda" in name:
        brand = next((b for b in DRINK_BRANDS if b in name), None)
        if brand is None and "coke" in name:
            brand = "coca-cola"
        if brand and "brand:" not in updated_cust.lower():
            updated_cust = (updated_cust + (", " if updated_cust else "") + f"brand: {brand}").strip(", ")
        size = "250ml" if "250" in name else ("500ml" if "500" in name else None)
        if size and "size:" not in updated_cust.lower():
            updated_cust = (updated_cust + (", " if updated_cust else "") + f"size: {size}").strip(", ")
        return "Cold Drink", 4, updated_cust
    
    # Generic match
    for key in sorted(PRODUCTS.keys(), key=len, reverse=True):
        if key in name:
            pid = PRODUCTS[key]
            cname = next((n for n, i in PRODUCTS.items() if i == pid and " " in n), None)
            if not cname:
                cname = "Custom Pizza" if pid == 1 else ("Chicken Burger" if pid == 2 else ("French Fries" if pid == 3 else "Cold Drink"))
            return cname, pid, updated_cust
    
    # Safe default if contains pizza
    if "pizza" in name:
        if "style:" not in updated_cust.lower():
            updated_cust = (updated_cust + (", " if updated_cust else "") + "style: classic").strip(", ")
        return "Custom Pizza", 1, updated_cust
    return None, None, updated_cust

# ------------------------------------------------------------
# JSON Parsing Helpers
# ------------------------------------------------------------
def _safe_json_extract(text: str) -> Dict[str, Any]:
    # Attempt whole
    try:
        obj = json.loads(text)
        if isinstance(obj, dict):
            return obj
    except Exception:
        pass
    
    # Try to find first {...}
    m = re.search(r'\{(?:[^{}]|(?R))*\}', text, flags=re.DOTALL)
    if m:
        try:
            obj = json.loads(m.group(0))
            if isinstance(obj, dict):
                return obj
        except Exception:
            pass
    
    # Fallback minimal
    return {"reply": "Could you repeat that?", "action": "none", "items": [], "tool_calls": []}

def extract_reply_and_items_legacy(response_text: str):
    """Back-compat with old 'Reply: ... Items: [...]' format if the model leaked text."""
    reply = "Could you repeat that?"
    items = []
    full_match = re.search(r'Reply:\s*([\s\S]*?)\s*Items:\s*(\[[\s\S]*?\])\s*$', response_text, re.DOTALL | re.IGNORECASE)
    if full_match:
        reply = full_match.group(1).strip()
        json_str = full_match.group(2).strip()
        try:
            js = json_str.replace("'", '"')
            js = re.sub(r',\s*([\]}])', r'\1', js)
            parsed = json.loads(js)
            if isinstance(parsed, list):
                items = parsed
            elif isinstance(parsed, dict):
                items = [parsed]
        except Exception:
            pass
    else:
        # looser
        reply_match = re.search(r'Reply:\s*([\s\S]*?)(?=Items:|$)', response_text, re.DOTALL | re.IGNORECASE)
        if reply_match:
            reply = reply_match.group(1).strip()
        json_match = re.search(r'\[[\s\S]*?\]', response_text)
        if json_match:
            try:
                js = json_match.group(0).replace("'", '"')
                js = re.sub(r',\s*([\]}])', r'\1', js)
                parsed = json.loads(js)
                if isinstance(parsed, list):
                    items = parsed
                elif isinstance(parsed, dict):
                    items = [parsed]
            except Exception:
                pass
        reply = re.sub(r'Items:\s*\[[\s\S]*\]\s*$', '', reply, flags=re.IGNORECASE).strip()
    return reply, items

# ------------------------------------------------------------
# Tiny Rule-Engine Fallback (LLM-free)
# ------------------------------------------------------------
CATALOG = {
    "pizza": {"id": 1, "name": "Custom Pizza"},
    "burger": {"id": 2, "name": "Chicken Burger"},
    "fries": {"id": 3, "name": "French Fries"},
    "drink": {"id": 4, "name": "Cold Drink"},
}

DRINK_BRANDS_MAP = {
    "pepsi": "pepsi",
    "thumbs up": "thumbs up",
    "thumbsup": "thumbs up",
    "mirinda": "mirinda",
    "jeeru": "jeeru",
    "dr pepper": "dr pepper",
    "drpepper": "dr pepper",
    "coke": "coca-cola",
    "coca cola": "coca-cola",
    "coca-cola": "coca-cola",
}

SIZES_MAP = {
    "250": "250ml", "250ml": "250ml",
    "500": "500ml", "500ml": "500ml",
    "small": "small", "sm": "small",
    "medium": "medium", "md": "medium",
    "large": "large", "lg": "large",
}

def _reply_obj(reply: str, action: str = "none", items: Optional[List[Dict[str, Any]]] = None, tool_calls: Optional[List[Dict[str, Any]]] = None) -> Dict[str, Any]:
    return {
        "reply": tighten_reply(reply),
        "action": action,
        "items": items or [],
        "tool_calls": tool_calls or [],
    }

def rule_engine_plan(message: str) -> Dict[str, Any]:
    text = cleanup_text(message)
    
    # menu discovery
    if re.search(r"\b(menu|what (do you|ya) have|options?)\b", text):
        return _reply_obj("Here's our menu.", "show_menu", [], [{"name": "get_products", "params": {}}])
    
    # total / cart
    if re.search(r"\b(total|bill|cart|checkout)\b", text):
        if "checkout" in text:
            return _reply_obj("Proceeding to checkout.", "checkout", [], [{"name": "place_order", "params": {}}])
        return _reply_obj("Here's your cart.", "show_total", [], [{"name": "get_cart", "params": {}}])
    
    # make it a meal with fries
    if re.search(r"\bmake it a meal( with)? fries?\b", text):
        item = {"product": "French Fries", "quantity": 1, "customization": "size: regular"}
        return _reply_obj("Added fries.", "add_to_cart", [item])
    
    # drinks: "add 1 pepsi 500ml"
    m = re.search(r"(?:add|give me|i want)?\s*(\d+)\s*(pepsi|mirinda|jeeru|dr ?pepper|thumbs ?up|coca ?-?cola)\s*(\d{3,4}ml|\d{3,4}|small|sm|medium|md|large|lg)?", text)
    if m:
        qty = int(m.group(1))
        brand_raw = (m.group(2) or "").replace(" ", " ").strip()
        size_raw = (m.group(3) or "").strip()
        brand = DRINK_BRANDS_MAP.get(brand_raw, brand_raw)
        size = SIZES_MAP.get(size_raw, SIZES_MAP.get(size_raw.replace("ml", ""), "")) or ""
        cust = f"brand: {brand}" + (f", size: {size}" if size else "")
        item = {"product": "Cold Drink", "quantity": qty, "customization": cust}
        pretty = f"{brand.title()} {size.upper() if size.endswith('ml') else size}".strip()
        return _reply_obj(f"Added {qty} {pretty or 'drink'}.", "add_to_cart", [item])
    
    # fries: "add 2 fries large"
    m = re.search(r"(?:add|give me|i want)?\s*(\d+)\s*(french fries|fries|chips)\s*(regular|reg|large|lg|small|sm)?", text)
    if m:
        qty = int(m.group(1))
        size_raw = (m.group(3) or "").strip()
        size = SIZES_MAP.get(size_raw, "regular")
        item = {"product": "French Fries", "quantity": qty, "customization": f"size: {size}"}
        return _reply_obj(f"Added {qty} fries.", "add_to_cart", [item])
    
    # burger with addon: "add 1 chicken burger jalapeno"
    m = re.search(r"(?:add|give me|i want)?\s*(\d+)\s*(?:chicken )?burger(?:s)?(?: .*?(cheese|bacon|jalapeño|jalapeno))?", text)
    if m:
        qty = int(m.group(1))
        addon = m.group(2)
        cust = f"add-ons: {('jalapeño' if addon and 'jalap' in addon else addon)}" if addon else ""
        item = {"product": "Chicken Burger", "quantity": qty, "customization": cust}
        return _reply_obj(f"Added {qty} burger.", "add_to_cart", [item])
    
    # pizza quick parse: "add 1 hawaiian pizza medium extra cheese"
    m = re.search(r"(?:add|give me|i want)?\s*(\d+)\s*([a-z ]+)?\s*pizza\s*(small|sm|medium|md|large|lg)?(.*)", text)
    if m:
        qty = int(m.group(1))
        style = (m.group(2) or "classic").strip()
        size_raw = (m.group(3) or "").strip()
        extras = (m.group(4) or "")
        extra_flags = []
        if re.search(r"extra cheese", extras): extra_flags.append("extra cheese")
        if re.search(r"jalap(e|e)ño|jalapeno", extras): extra_flags.append("jalapeño")
        if re.search(r"olives?", extras): extra_flags.append("olives")
        parts = [f"style: {style}"]
        if size_raw:
            sr = SIZES_MAP.get(size_raw, size_raw)
            parts.append(f"size: {sr}")
        if extra_flags:
            parts.append("extras: " + ", ".join(extra_flags))
        cust = ", ".join(parts)
        item = {"product": "Custom Pizza", "quantity": qty, "customization": cust}
        return _reply_obj(f"Added {qty} {style.strip().title()} pizza.", "add_to_cart", [item])
    
    # smalltalk
    if re.search(r"\b(hi|hello|hey|how are you)\b", text):
        return _reply_obj("Hi! What would you like to order?", "smalltalk", [])
    
    # default
    return _reply_obj("Okay.", "none", [])

# ------------------------------------------------------------
# LLM Wrapper
# ------------------------------------------------------------
def _new_llm(model: str, temperature: float) -> Optional["ChatOpenAI"]:
    if not USE_OPENAI:
        return None
    try:
        return ChatOpenAI(model=model, temperature=temperature, max_tokens=600)
    except Exception:
        return None

# ------------------------------------------------------------
# Planner
# ------------------------------------------------------------
class Planner:
    def __init__(self, config: PlannerConfig, tool_names: List[str]):
        self.cfg = config
        self.tools = tool_names
        self.llm = _new_llm(model=config.model, temperature=config.temperature)
    
    def _messages(self, user_input: str, chat_history: List[Dict[str, Any]], user_context: Dict[str, Any]) -> List[Any]:
        system = SYSTEM_TEMPLATE.format(
            persona_name=self.cfg.persona_name,
            persona_style=self.cfg.persona_style
        )
        
        # Very light context injection
        ctx_lines = []
        if user_context:
            if user_context.get("name"):
                ctx_lines.append(f"User Name: {user_context['name']}")
            if user_context.get("preferences"):
                ctx_lines.append(f"Preferences: {json.dumps(user_context['preferences'], ensure_ascii=False)}")
            if user_context.get("order_history"):
                recent = user_context["order_history"][-3:]
                ctx_lines.append(f"Recent Orders: {json.dumps(recent, ensure_ascii=False)}")
            if user_context.get("loyalty_points"):
                ctx_lines.append(f"Loyalty Points: {user_context['loyalty_points']}")
        
        messages: List[Any] = [SystemMessage(content=system)]
        if ctx_lines:
            messages.append(HumanMessage(content="USER CONTEXT\n" + "\n".join(ctx_lines)))
        
        # Replay short history (keep prior items for continuity)
        for entry in chat_history[-20:]:
            if entry.get("role") == "user":
                messages.append(HumanMessage(content=entry.get("content", "")))
            elif entry.get("role") == "neo":
                prev_reply = entry.get("content", "")
                ai_raw_items = entry.get("raw_items", [])
                messages.append(AIMessage(content=json.dumps({
                    "reply": prev_reply,
                    "items": ai_raw_items
                }, ensure_ascii=False)))
        
        # Current user input (post-cleanup)
        messages.append(HumanMessage(content=user_input))
        return messages
    
    def run_planner(self, user_input: str, chat_history: List[Dict[str, Any]], user_context: Dict[str, Any], session_id: str) -> Dict[str, Any]:
        """
        Returns a dict:
        { reply, action, items: [{productId, productName, quantity, customization}], raw_items, tool_calls }
        """
        cleaned = cleanup_text(user_input)
        
        # If no LLM available, use rule-engine
        if self.llm is None:
            plan = rule_engine_plan(cleaned)
            return self._normalize_plan(plan)
        
        # Try LLM, fall back to rule engine if it errors
        try:
            msgs = self._messages(cleaned, chat_history, user_context)
            raw = self.llm.invoke(msgs).content  # type: ignore[attr-defined]
            parsed = _safe_json_extract(raw)
            
            if parsed.get("items") is None and ("Reply:" in raw or "Items:" in raw):
                legacy_reply, legacy_items = extract_reply_and_items_legacy(raw)
                parsed.setdefault("reply", legacy_reply)
                parsed.setdefault("items", legacy_items)
            
            return self._normalize_plan(parsed)
        except Exception:
            plan = rule_engine_plan(cleaned)
            return self._normalize_plan(plan)
    
    def _normalize_plan(self, parsed: Dict[str, Any]) -> Dict[str, Any]:
        # Sanitize / tighten
        reply = tighten_reply(str(parsed.get("reply", "")).strip() or "Okay.")
        action = parsed.get("action", "none")
        tool_calls = parsed.get("tool_calls") or []
        items_raw = parsed.get("items") or []
        
        # Normalize items into frontend contract
        final_items: List[Dict[str, Any]] = []
        unavailable_notes = []
        if isinstance(items_raw, list):
            for item in items_raw:
                if not isinstance(item, dict):
                    continue
                product_name_raw = item.get("product") or item.get("item")
                if not isinstance(product_name_raw, str) or not product_name_raw.strip():
                    continue
                # Quantity normalization
                q = item.get("quantity", 1)
                if isinstance(q, str):
                    q = re.sub(r"[^\d]", "", q) or "1"
                    try:
                        q = int(q)
                    except Exception:
                        q = 1
                # Fallback: guess from name ('36 pizza' → 36)
                m = re.search(r"\b(\d{1,3})\b", (product_name_raw or ""))
                if m and q == 1:
                    q = int(m.group(1))
                q = max(1, min(q, 99))  # Clamp between 1-99
                customization_raw = item.get("customization", "")
                cname, pid, cust = map_product_name_and_customization(product_name_raw, customization_raw)
                # Check for unavailable items
                if "bacon" in cust.lower():
                    if not AVAILABLE.get("bacon", False):
                        unavailable_notes.append("Bacon isn't available.")
                        # Remove bacon from customization
                        parts = [p.strip() for p in cust.split(",") if "bacon" not in p.lower()]
                        cust = ", ".join(parts)
                if pid:
                    final_items.append({
                        "productId": pid,
                        "productName": cname,
                        "quantity": q,
                        "customization": cust or ""
                    })
        
        safe_tool_calls = []
        for tc in tool_calls:
            if isinstance(tc, dict) and (not self.tools or tc.get("name") in self.tools):
                safe_tool_calls.append(tc)
        
        return {
            "reply": reply,
            "action": action,
            "items": final_items,
            "raw_items": items_raw,
            "tool_calls": safe_tool_calls,
            "meta": {"unavailable_notes": unavailable_notes} if unavailable_notes else {}
        }
    
    def refine_with_tools(self, original_plan: Dict[str, Any], tool_feedback: List[Dict[str, Any]],
                         chat_history: List[Dict[str, Any]], user_context: Dict[str, Any],
                         session_id: str) -> Dict[str, Any]:
        """
        Feed tool results back for a crisp, speakable reply.
        If no LLM, compose a compact reply locally.
        """
        brief_tools = []
        for tf in tool_feedback:
            brief_tools.append({
                "name": tf.get("name"),
                "ok": tf.get("ok"),
                "result": tf.get("result") if tf.get("ok") else {"error": tf.get("error")}
            })
        
        # No LLM: local summarization
        if self.llm is None:
            parts = []
            for t in brief_tools:
                nm = t.get("name")
                if nm == "get_products":
                    parts.append("Showing menu.")
                elif nm == "get_cart":
                    parts.append("Here's your cart.")
                elif nm == "place_order":
                    parts.append("Order placed.")
                elif t.get("ok") is False:
                    parts.append("A tool failed.")
            reply = tighten_reply(" ".join(parts) or original_plan.get("reply", "Okay."))
            return {
                "reply": reply,
                "action": original_plan.get("action", "none"),
                "items": original_plan.get("items", []),
                "raw_items": original_plan.get("raw_items", []),
            }
        
        # With LLM
        try:
            system = f"You are {self.cfg.persona_name}. Write a short, friendly, TTS-ready one-liner about these tool results. No extra text."
            human = json.dumps({
                "original_reply": original_plan.get("reply"),
                "action": original_plan.get("action"),
                "items": original_plan.get("items"),
                "tools": brief_tools
            }, ensure_ascii=False)
            msgs = [SystemMessage(content=system), HumanMessage(content=human)]  # type: ignore
            raw = self.llm.invoke(msgs).content  # type: ignore[attr-defined]
            updated = _safe_json_extract(raw)
            if isinstance(updated, dict) and "reply" in updated:
                reply = updated.get("reply") or original_plan.get("reply", "")
            else:
                reply = raw if isinstance(raw, str) else original_plan.get("reply", "")
        except Exception:
            reply = original_plan.get("reply", "Okay.")
        
        return {
            "reply": tighten_reply(reply),
            "action": original_plan.get("action", "none"),
            "items": original_plan.get("items", []),
            "raw_items": original_plan.get("raw_items", []),
        }

# ------------------------------------------------------------
# Back-compat shim (optional)
# ------------------------------------------------------------
def run_planner(user_input: str, chat_history: List[Dict[str, Any]], user_context: Optional[Dict[str, Any]] = None):
    """
    Backward-compatible wrapper so existing imports keep working.
    NOTE: This returns only {reply, items, raw_items} and does not execute tools.
    """
    p = Planner(config=PlannerConfig(), tool_names=[])
    plan = p.run_planner(
        user_input=cleanup_text(user_input),
        chat_history=chat_history or [],
        user_context=user_context or {},
        session_id="legacy",
    )
    return {
        "reply": plan.get("reply", ""),
        "items": plan.get("items", []),
        "raw_items": plan.get("raw_items", []),
    }