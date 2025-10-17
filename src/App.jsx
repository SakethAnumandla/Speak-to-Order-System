// App.jsx - Enhanced with better visibility, Indian Rupee currency, improved AI, and modern UI
import React, { useState, useEffect, useRef, useCallback } from "react";
import { createRoot } from "react-dom/client";
import axios from "axios";
import {
  Mic,
  MicOff,
  ShoppingCart,
  Plus,
  Minus,
  Trash2,
  X,
  Star,
  Clock,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
  Send,
  MessageSquare,
  Menu,
  XCircle,
  Keyboard,
  Settings,
  Download,
  Trash,
} from "lucide-react";
import "./App.css";
import "./styles/AudioControls.css";
import useAudio from "./hooks/useAudio";
import {
  calcLineSubtotal,
  calcPricing,
  normalizedDiscountPct,
} from "./lib/pricing";
import LanguageSelector from "./components/LanguageSelector";

// Speech Manager
let synth = window.speechSynthesis;
let selectedVoice = null;
let isSpeaking = false;
let resumeASRTimer = null;

function pickVoice(prefer = { locale: "en-GB", genderHint: "female" }) {
  const all = synth.getVoices();
  const byLocale = all.filter((v) =>
    (v.lang || "").toLowerCase().startsWith((prefer.locale || "").toLowerCase())
  );
  const ranked = [
    ...byLocale.filter((v) =>
      /female|uk|google uk|libby|sonia|susan|hazel/i.test(v.name)
    ),
    ...byLocale,
    ...all,
  ];
  return ranked[0] || all[0] || null;
}

function ensureVoice() {
  if (
    selectedVoice &&
    synth &&
    synth.getVoices().some((v) => v.voiceURI === selectedVoice.voiceURI)
  )
    return;
  selectedVoice = pickVoice();
}

export function speakWithOneTrueVoice(
  text,
  { rate = 1, pitch = 1, onstart, onend } = {}
) {
  if (!text || !synth) return;
  ensureVoice();
  window.__asrPause && window.__asrPause();
  synth.cancel();
  isSpeaking = true;
  const chunks = String(text).match(/.{1,180}(\s|$)/g) || [text];
  let idx = 0;
  const speakNext = () => {
    if (idx >= chunks.length) {
      isSpeaking = false;
      if (onend) onend();
      clearTimeout(resumeASRTimer);
      resumeASRTimer = setTimeout(
        () => window.__asrResume && window.__asrResume(),
        250
      );
      return;
    }
    const uttr = new SpeechSynthesisUtterance(chunks[idx++]);
    if (selectedVoice) uttr.voice = selectedVoice;
    uttr.lang = (selectedVoice && selectedVoice.lang) || "en-GB";
    uttr.rate = rate;
    uttr.pitch = pitch;
    uttr.onstart = () => onstart && onstart();
    uttr.onend = speakNext;
    uttr.onerror = speakNext;
    synth.speak(uttr);
  };
  speakNext();
}

if (window && "speechSynthesis" in window) {
  window.speechSynthesis.onvoiceschanged = ensureVoice;
  ensureVoice();
}

// Tagging & Recommendations
const PRODUCT_TAGS = [
  { key: "fries", aliases: ["fries", "french fries", "chips"] },
  {
    key: "burger",
    aliases: ["burger", "chicken burger", "veg burger", "beef burger"],
  },
  {
    key: "pizza",
    aliases: ["pizza", "margherita", "pepperoni", "hawaiian", "chicken tikka"],
  },
  {
    key: "drink",
    aliases: [
      "coke",
      "coca cola",
      "pepsi",
      "mirinda",
      "dr pepper",
      "sprite",
      "thumbs up",
      "thumbsup",
      "jeeru",
    ],
  },
];

const RECOMMENDATIONS = {
  fries: [
    "Add 1 cheesy fries",
    "Add 1 peri peri fries",
    "Add 1 salsa fries",
    "Add 1 Coca Cola 500ml",
    "Add 1 Mirinda 500ml",
    "Add 1 Dr Pepper 500ml",
  ],
  burger: [
    "Add cheese to my burger",
    "Make it a meal with fries",
    "Add 1 Pepsi 500ml",
    "Add 1 Sprite 500ml",
  ],
  pizza: [
    "Add extra cheese",
    "Add jalapeño topping",
    "Add olives topping",
    "Add 1 garlic bread",
  ],
  drink: ["Add ice", "Add 1 fries", "Add 1 brownie"],
};

function findPrimaryTag(text) {
  const t = (text || "").toLowerCase();
  for (const tag of PRODUCT_TAGS) {
    if (tag.aliases.some((a) => t.includes(a))) return tag.key;
  }
  return null;
}

// Crisping & Echo Helpers
function crispify(reply) {
  if (!reply) return "Okay.";
  let r = reply.trim().replace(/\s+/g, " ");
  const addMatch = r.match(
    /(?:i['’]?(?:ve)?\s*)?added\s+(\d+)\s+([a-z ]+?)(?:[.!?,]|$)/i
  );
  if (addMatch) {
    const qty = addMatch[1];
    const item = addMatch[2].trim();
    return `Added ${qty} ${item}.`;
  }
  const addCart = r.match(/added\s+(.+?)\s+to (?:the|your)\s+cart/i);
  if (addCart) return `Added ${addCart[1]}.`;
  const first = r.split(/(?<=\.|\?|!)/)[0];
  return first.length <= 90 ? first : first.slice(0, 90).trim() + "…";
}

const normalize = (s = "") =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const tokenSet = (s) => new Set(normalize(s).split(" ").filter(Boolean));

const overlapSim = (a, b) => {
  const A = tokenSet(a),
    B = tokenSet(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / Math.min(A.size, B.size);
};

const isEchoLike = (userText, neoText) => {
  if (!userText || !neoText) return false;
  const u = normalize(userText),
    n = normalize(neoText);
  if (u.length < 6) return false;
  if (n.includes(u) || u.includes(n)) return true;
  return overlapSim(u, n) >= 0.6;
};

function guessLastThing({ lastUser, lastAgent, items }) {
  if (items && items.length > 0) {
    const it = items[items.length - 1];
    return it.productName || "";
  }
  const fromAgent = (lastAgent || "").match(
    /(?:i['’]?(?:ve)?\s*)?added\s+\d+\s+([a-z ]+?)(?:[.!?,]|$)/i
  );
  if (fromAgent) return fromAgent[1];
  return lastUser || "";
}

// API base
const API_BASE_URL = "http://localhost:5002";
const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

function App() {
  // PRODUCTS
  const [products, setProducts] = useState([
    {
      id: 1,
      name: "Custom Pizza",
      price: 320,
      image: "🍕",
      description: "Build your pizza (style, size, extras)",
      popular: true,
      prepTime: 15,
      tags: ["pizza", "customizable"],
      stock: 25,
      options: [
        {
          key: "style",
          label: "Style",
          type: "single",
          values: [
            { id: "classic", label: "Classic", upcharge: 0 },
            { id: "bbq", label: "BBQ", upcharge: 50 },
            { id: "hawaiian", label: "Hawaiian", upcharge: 50 },
            { id: "chicken", label: "Chicken Pizza", upcharge: 75 },
            { id: "tikka", label: "Chicken Tikka", upcharge: 100 },
          ],
        },
        {
          key: "size",
          label: "Size",
          type: "single",
          values: [
            { id: "sm", label: "Small", upcharge: 0 },
            { id: "md", label: "Medium", upcharge: 100 },
            { id: "lg", label: "Large", upcharge: 200 },
          ],
        },
        {
          key: "extras",
          label: "Extras",
          type: "multi",
          values: [
            { id: "olives", label: "Olives", upcharge: 25 },
            { id: "mushrooms", label: "Mushrooms", upcharge: 25 },
            { id: "jalapeno", label: "Jalapeño", upcharge: 25 },
            { id: "paneer", label: "Paneer", upcharge: 40 },
            { id: "cheese", label: "Extra Cheese", upcharge: 50 },
          ],
        },
      ],
    },
    {
      id: 2,
      name: "Chicken Burger",
      price: 180,
      image: "🍔",
      description: "Juicy chicken patty with fresh vegetables",
      popular: true,
      prepTime: 10,
      tags: ["burger", "popular"],
      stock: 40,
      options: [
        {
          key: "addons",
          label: "Add-ons",
          type: "multi",
          values: [
            { id: "cheese", label: "Cheese Slice", upcharge: 25 },
            { id: "bacon", label: "Bacon", upcharge: 50 },
            { id: "jalapeno", label: "Jalapeño", upcharge: 20 },
          ],
        },
      ],
    },
    {
      id: 3,
      name: "French Fries",
      price: 120,
      image: "🍟",
      description: "Crispy golden fries with seasoning",
      prepTime: 5,
      tags: ["side"],
      stock: 60,
      options: [
        {
          key: "size",
          label: "Size",
          type: "single",
          values: [
            { id: "reg", label: "Regular", upcharge: 0 },
            { id: "lg", label: "Large", upcharge: 50 },
          ],
        },
      ],
    },
    {
      id: 4,
      name: "Cold Drink",
      price: 60,
      image: "🥤",
      description: "Chilled beverage",
      prepTime: 1,
      tags: ["drink", "cold drink"],
      stock: 100,
      options: [
        {
          key: "brand",
          label: "Brand",
          type: "single",
          values: [
            { id: "pepsi", label: "Pepsi", upcharge: 0 },
            { id: "thumbsup", label: "Thumbs Up", upcharge: 0 },
            { id: "mirinda", label: "Mirinda", upcharge: 0 },
            { id: "jeeru", label: "Jeeru", upcharge: 0 },
            { id: "drpepper", label: "Dr Pepper", upcharge: 25 },
          ],
        },
        {
          key: "size",
          label: "Size",
          type: "single",
          values: [
            { id: "250", label: "250ml", upcharge: 0 },
            { id: "500", label: "500ml", upcharge: 25 },
          ],
        },
      ],
    },
  ]);

  // STATE
  const [cart, setCart] = useState([]);
  const [listening, setListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentUser] = useState("user_" + Date.now());
  const [showCheckout, setShowCheckout] = useState(false);
  const [availableCoupons] = useState([
    { code: "SAVE10", discount: 0.1 },
    { code: "SAVE20", discount: 0.2 },
  ]);
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [taxRate] = useState(0.08);
  const [deliveryFee, setDeliveryFee] = useState(40);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [taxAmount, setTaxAmount] = useState(0);
  const [selectedOffer, setSelectedOffer] = useState(null);
  const offers = [
    {
      id: "NEW20",
      label: "20% off for new users",
      discountPct: 0.2,
      guard: (ctx) => ctx.isNewUser,
    },
    {
      id: "PIZZA10",
      label: "10% off pizzas",
      discountPct: 0.1,
      guard: (ctx) => ctx.cartHas("pizza"),
    },
    {
      id: "COMBO5",
      label: "5% off 3+ items",
      discountPct: 0.05,
      guard: (ctx) => ctx.totalQty >= 3,
    },
  ];

  // UI / chat / audio
  const [theme, setTheme] = useState("modern"); // Changed default to modern theme
  const [conversationLog, setConversationLog] = useState([]);
  const [voiceCommand] = useState("");
  const [showWelcome, setShowWelcome] = useState(true);
  const [userPreferences, setUserPreferences] = useState({});
  const [userName, setUserName] = useState("");
  const [apiStatus, setApiStatus] = useState("unknown");
  const [apiError, setApiError] = useState("");
  const [speechRecognitionSupported, setSpeechRecognitionSupported] =
    useState(true);
  const [speechPermissionGranted, setSpeechPermissionGranted] = useState(true);
  const [apiChecked, setApiChecked] = useState(false);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voicePermissionRequested, setVoicePermissionRequested] =
    useState(false);
  const [showClearCartConfirm, setShowClearCartConfirm] = useState(false);
  const [activeStep, setActiveStep] = useState(1);
  const [notification, setNotification] = useState(null);

  // Chat UI state
  const [inputText, setInputText] = useState("");
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Mode toggles
  const [inputMode, setInputMode] = useState("both"); // 'voice', 'text', 'both'
  const [outputMode, setOutputMode] = useState("both"); // 'voice', 'text', 'both'

  // Language support
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [supportedLanguages, setSupportedLanguages] = useState({});
  const [languageLoaded, setLanguageLoaded] = useState(false);

  // Customization modal
  const [showCustomize, setShowCustomize] = useState(false);
  const [customProduct, setCustomProduct] = useState(null);
  const [selections, setSelections] = useState({});

  // Delivery address
  const [address, setAddress] = useState({
    name: "",
    phone: "",
    street: "",
    area: "",
    city: "",
    pin: "",
  });

  // Audio hook
  const {
    isAudioReady,
    isSpeaking,
    error: audioError,
    speak,
    stopSpeaking,
    availableVoices: audioAvailableVoices,
    selectedVoice,
    setSelectedVoice,
  } = useAudio();

  const recognitionRef = useRef(null);
  const chatLogRef = useRef(null);

  // Anti-echo guards
  const ttsGuardUntilRef = useRef(0);
  const lastNeoUtteranceRef = useRef("");

  // Hint throttling
  const lastMenuHintAtRef = useRef(0);
  const userTurnsSinceHintRef = useRef(0);

  // CTA cadence state
  const ctaStateRef = useRef({ sinceAsk: 0, lastAskAt: 0 });
  const CTA_VARIANTS = [" Add more?", " Want anything else?"];

  // Crisp/raw + recommendations context
  const [latestAgentRaw, setLatestAgentRaw] = useState("");
  const [recKey, setRecKey] = useState(null);

  // Typing indicator
  const [isTyping, setIsTyping] = useState(false);

  // HELPERS
  function computeUpcharges(product, sels) {
    if (!product?.options) return 0;
    let up = 0;
    product.options.forEach((opt) => {
      if (opt.type === "single") {
        const v = opt.values.find((vv) => vv.id === sels[opt.key]);
        if (v) up += Number(v.upcharge || 0);
      } else {
        const arr = sels[opt.key] || [];
        arr.forEach((id) => {
          const v = opt.values.find((vv) => vv.id === id);
          if (v) up += Number(v.upcharge || 0);
        });
      }
    });
    return up;
  }

  function summarizeSelections(product, sels) {
    if (!product?.options) return "";
    const parts = [];
    product.options.forEach((opt) => {
      if (opt.type === "single") {
        const v = opt.values.find((vv) => vv.id === sels[opt.key]);
        if (v) parts.push(`${opt.label}: ${v.label}`);
      } else {
        const arr = sels[opt.key] || [];
        if (arr.length) {
          const labels = arr
            .map((id) => opt.values.find((vv) => vv.id === id)?.label)
            .filter(Boolean)
            .join(", ");
          if (labels) parts.push(`${opt.label}: ${labels}`);
        }
      }
    });
    return parts.join(" • ");
  }

  function shouldShowMenuHint() {
    const now = Date.now();
    const enoughTime = now - lastMenuHintAtRef.current > 45000;
    const enoughTurns = userTurnsSinceHintRef.current >= 2;
    if (enoughTime && enoughTurns) {
      lastMenuHintAtRef.current = now;
      userTurnsSinceHintRef.current = 0;
      return true;
    }
    return false;
  }

  const maybeCTA = useCallback(() => {
    const now = Date.now();
    const s = ctaStateRef.current;
    const longEnough = now - s.lastAskAt > 15000;
    const enoughTurns = s.sinceAsk >= 2;
    if (longEnough || enoughTurns) {
      s.sinceAsk = 0;
      s.lastAskAt = now;
      return CTA_VARIANTS[Math.floor(Math.random() * CTA_VARIANTS.length)];
    }
    s.sinceAsk++;
    return "";
  }, []);

  const formatDirect = useCallback(
    (reply, { menuHint = true } = {}) => {
      const base = crispify(reply);
      const cta = maybeCTA();
      const longHint =
        " We have pizzas, burgers, fries, and cold drinks (Pepsi, Thumbs Up, Mirinda, Jeeru, Dr Pepper).";
      if (menuHint && cta && shouldShowMenuHint()) {
        return `${base}${cta}${longHint}`;
      }
      return `${base}${cta}`;
    },
    [maybeCTA]
  );

  const pushNeo = useCallback(
    (text, { speakIt = true, useMenuHint = true } = {}) => {
      const out = formatDirect(text, { menuHint: useMenuHint });
      if (/\?\s*$/.test(out)) {
        ctaStateRef.current.sinceAsk = 0;
        ctaStateRef.current.lastAskAt = Date.now();
      }
      setConversationLog((p) => [...p, { role: "neo", text: out }]);

      // Determine if we should speak based on output mode
      const shouldSpeak =
        (outputMode === "voice" || outputMode === "both") && speakIt;
      if (shouldSpeak) speakReply(out);
      return out;
    },
    [formatDirect, outputMode]
  );

  // API health & user context
  const checkApiHealth = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/health`, {
        timeout: 5000,
        headers: { "Content-Type": "application/json" },
      });
      if (response.data.success) {
        setApiStatus("healthy");
        setApiError("");
        setApiChecked(true);
      } else {
        setApiStatus("unhealthy");
        setApiError("API returned unsuccessful status");
        setApiChecked(true);
      }
    } catch (error) {
      setApiStatus("error");
      setApiChecked(true);
      if (error.response) {
        setApiError(`Server error: ${error.response.status}`);
      } else if (error.request) {
        setApiError(
          "No response from server. Check if the backend is running."
        );
      } else {
        setApiError("Request setup error: " + error.message);
      }
    }
  };

  const loadUserContext = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/user/context`, {
        headers: { "X-User-Id": currentUser },
        timeout: 5000,
      });
      if (response.data.success) {
        const context = response.data.context;
        if (context.name) setUserName(context.name);
        if (context.preferences) setUserPreferences(context.preferences);
      }
    } catch (error) {
      console.error("Error loading user context:", error);
    }
  };

  const saveUserPreferences = async (preferences) => {
    try {
      setUserPreferences(preferences);
      await axios.put(
        `${API_BASE_URL}/api/user/preferences`,
        { preferences },
        { headers: { "X-User-Id": currentUser }, timeout: 5000 }
      );
    } catch (error) {
      console.error("Error saving user preferences:", error);
    }
  };

  // Load supported languages
  useEffect(() => {
    const loadLanguages = async () => {
      try {
        const response = await axios.get(`${API_BASE_URL}/api/languages`);
        if (response.data.success) {
          setSupportedLanguages(response.data.languages);
          setLanguageLoaded(true);
        }
      } catch (error) {
        console.error("Failed to load languages:", error);
        // Fallback to English only
        setSupportedLanguages({ en: { name: "English", native: "English" } });
        setLanguageLoaded(true);
      }
    };
    loadLanguages();
  }, []);

  // Update speech recognition language when selected language changes
  useEffect(() => {
    if (recognitionRef.current && selectedLanguage) {
      const langMap = {
        en: "en-IN",
        hi: "hi-IN",
        te: "te-IN",
        ta: "ta-IN",
        kn: "kn-IN",
        ml: "ml-IN",
        bn: "bn-IN",
        gu: "gu-IN",
        mr: "mr-IN",
        pa: "pa-IN",
      };
      recognitionRef.current.lang = langMap[selectedLanguage] || "en-IN";
      console.log(
        `🌐 Speech recognition language set to: ${recognitionRef.current.lang}`
      );
    }
  }, [selectedLanguage]);

  // INIT + WELCOME
  useEffect(() => {
    document.body.className = theme;
    if (!SpeechRecognition) {
      setSpeechRecognitionSupported(false);
      const err =
        "Speech recognition is not supported in your browser. Please try using Chrome or Edge.";
      setConversationLog([{ role: "neo", text: err }]);
      lastNeoUtteranceRef.current = err;
    }
    loadUserContext();
    checkApiHealth();
    const healthInterval = setInterval(checkApiHealth, 30000);
    const welcomeTimer = setTimeout(() => {
      setShowWelcome(false);
      const initialGreeting = userName
        ? `Welcome back to Neo-Bistro, ${userName}! I'm your AI assistant. You can order by voice or text in multiple languages. How can I help you today?`
        : "Welcome to Neo-Bistro! I'm your AI assistant. You can order by voice or text in multiple Indian languages. How can I help you today?";
      setConversationLog([{ role: "neo", text: initialGreeting }]);
      lastNeoUtteranceRef.current = initialGreeting;
    }, 3000);

    const handleKeyDown = (e) => {
      if (e.code === "Space" && e.target === document.body) {
        e.preventDefault();
        toggleListening();
      }
      if (e.code === "Escape" && listening) {
        toggleListening();
      }
      if (e.code === "KeyM" && e.ctrlKey) {
        e.preventDefault();
        toggleVoiceMute();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(welcomeTimer);
      clearInterval(healthInterval);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [userName]);

  useEffect(() => {
    document.body.className = theme;
  }, [theme]);

  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [conversationLog]);

  // Auto-apply best coupon when cart is updated
  useEffect(() => {
    if (cart.length > 0 && availableCoupons.length > 0) {
      // Find the best available coupon (highest discount)
      const bestCoupon = availableCoupons.reduce((best, coupon) =>
        coupon.discount > best.discount ? coupon : best
      );

      // Apply the best coupon if none is already applied
      if (!appliedCoupon || bestCoupon.discount > appliedCoupon.discount) {
        applyCoupon(bestCoupon.code);
      }
    }
  }, [cart]);

  // MIC CONTROL
  const startListeningSafely = useCallback(() => {
    const now = Date.now();
    if (now < ttsGuardUntilRef.current) {
      const wait = ttsGuardUntilRef.current - now + 50;
      setTimeout(() => startListeningSafely(), wait);
      return;
    }
    try {
      if (
        recognitionRef.current &&
        !isProcessing &&
        !isSpeaking &&
        !listening
      ) {
        recognitionRef.current.start();
      }
    } catch (e) {
      console.warn("Direct start failed:", e?.name || e);
    }
  }, [isProcessing, isSpeaking, listening]);

  useEffect(() => {
    if (!isSpeaking && !isProcessing && !listening) {
      startListeningSafely();
    }
  }, [isSpeaking, isProcessing, listening, startListeningSafely]);

  const speakReply = useCallback(
    async (text, callback = () => {}) => {
      try {
        recognitionRef.current?.stop();
        setListening(false);
      } catch {}
      const DURING_SPEAK_BUFFER_MS = 200;
      const AFTER_SPEAK_COOLDOWN_MS = 1300;
      ttsGuardUntilRef.current = Date.now() + DURING_SPEAK_BUFFER_MS;
      lastNeoUtteranceRef.current = text;
      if (voiceMuted) {
        ttsGuardUntilRef.current = Date.now() + AFTER_SPEAK_COOLDOWN_MS;
        callback && callback();
        startListeningSafely();
        return;
      }
      try {
        await speakWithOneTrueVoice(text, {
          onstart: () => {},
          onend: callback,
        });
      } catch (error) {
        console.error("speakReply failed:", error);
        setNotification({ message: "Failed to speak response", type: "error" });
      } finally {
        ttsGuardUntilRef.current = Date.now() + AFTER_SPEAK_COOLDOWN_MS;
        callback && callback();
        startListeningSafely();
      }
    },
    [voiceMuted, startListeningSafely]
  );

  // SR SETUP
  useEffect(() => {
    if (
      !("webkitSpeechRecognition" in window) &&
      !("SpeechRecognition" in window)
    ) {
      console.error("Speech recognition not supported");
      return;
    }
    let echoGuard = "";
    let isASRActive = false;
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-GB";
    recognition.maxAlternatives = 1;
    let isProcessingSpeech = false;

    recognition.onstart = () => {
      if (Date.now() < ttsGuardUntilRef.current) {
        try {
          recognition.stop();
        } catch {}
        return;
      }
      setListening(true);
      isProcessingSpeech = false;
    };

    recognition.onresult = (event) => {
      if (Date.now() < ttsGuardUntilRef.current) return;
      if (isProcessingSpeech) return;
      const transcript = (event.results[0][0].transcript || "").trim();
      if (!transcript) return;
      userTurnsSinceHintRef.current += 1;
      const ai = lastNeoUtteranceRef.current || "";
      if (isEchoLike(transcript, ai)) {
        return;
      }
      setListening(false);
      isProcessingSpeech = true;
      setConversationLog((prev) => [
        ...prev,
        { role: "user", text: transcript },
      ]);
      const cleaned = transcript.toLowerCase().replace(/\s+/g, " ").trim();
      if (
        cleaned === "i want" ||
        cleaned === "i want to order" ||
        cleaned === "i want something"
      ) {
        const nudge =
          'Sure—try saying something like "two Chicken Burgers", "one Hawaiian pizza", or "a 500ml Pepsi".';
        pushNeo(nudge, { speakIt: true, useMenuHint: true });
        return;
      }
      processVoiceCommand(transcript);
    };

    recognition.onerror = (event) => {
      setListening(false);
      isProcessingSpeech = false;
      if (event.error !== "not-allowed") {
        setTimeout(() => startListeningSafely(), 1000);
      }
    };

    recognition.onend = () => {
      setListening(false);
      isProcessingSpeech = false;
      if (!isProcessing && !isSpeaking) {
        setTimeout(() => startListeningSafely(), 500);
      }
    };

    recognitionRef.current = recognition;

    window.__asrPause = () => {
      isASRActive = false;
      try {
        if (recognition) recognition.stop();
      } catch {}
    };

    window.__asrResume = () => {
      if (!recognition) return;
      isASRActive = true;
      try {
        recognition.start();
      } catch {}
    };

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [isProcessing, isSpeaking, startListeningSafely, pushNeo]);

  // UI CONTROLS
  const toggleVoiceMute = useCallback(() => {
    const newMute = !voiceMuted;
    setVoiceMuted(newMute);
    localStorage.setItem("voiceMuted", JSON.stringify(newMute));
    if (!newMute) {
      speakReply("Voice output is now unmuted.");
    } else {
      stopSpeaking();
      const msg = "Voice output is now muted.";
      setConversationLog((prev) => [...prev, { role: "neo", text: msg }]);
      lastNeoUtteranceRef.current = msg;
      startListeningSafely();
    }
  }, [voiceMuted, speakReply, stopSpeaking, startListeningSafely]);

  const toggleListening = () => {
    if (!speechRecognitionSupported) {
      pushNeo(
        "Speech recognition is not supported in your browser. Please try using Chrome or Edge.",
        { speakIt: true, useMenuHint: false }
      );
      return;
    }
    if (!speechPermissionGranted) {
      pushNeo(
        "Microphone access was denied. Please enable it in your browser settings and refresh the page.",
        { speakIt: true, useMenuHint: false }
      );
      return;
    }
    if (listening || isProcessing || isSpeaking) {
      recognitionRef.current?.stop();
      setListening(false);
    } else {
      try {
        recognitionRef.current.start();
      } catch (e) {
        const msg =
          e.name === "InvalidStateError"
            ? "Speech recognition is already running. Please wait a moment and try again."
            : "It seems I can't start the microphone right now. Please check your browser permissions.";
        pushNeo(msg, { speakIt: true, useMenuHint: false });
      }
    }
  };

  // Handle text input submission
  const handleSendText = () => {
    if (inputText.trim() === "") return;

    // Add to conversation log as user
    setConversationLog((prev) => [...prev, { role: "user", text: inputText }]);

    // Process the command
    processVoiceCommand(inputText);

    // Clear input
    setInputText("");
  };

  // Clear conversation history
  const clearConversation = () => {
    setConversationLog([]);
    const reply = "Conversation history cleared. How can I help you?";
    setConversationLog([{ role: "neo", text: reply }]);
    lastNeoUtteranceRef.current = reply;
    if (outputMode === "voice" || outputMode === "both") {
      speakReply(reply);
    }
  };

  // Download conversation history
  const downloadConversation = () => {
    const data = conversationLog
      .map((msg) => `${msg.role.toUpperCase()}: ${msg.text}`)
      .join("\n\n");
    const blob = new Blob([data], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `neo-bistro-conversation-${new Date()
      .toISOString()
      .slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // AI COMMANDS
  const processVoiceCommand = async (command) => {
    if (!command) return;
    let cmd = command
      .toLowerCase()
      .replace(/\btoo\b/g, "two")
      .replace(/\bto\b/g, "two");
    if (cmd.includes("checkout")) {
      setShowCheckout(true);
      return;
    }
    if (cmd.startsWith("apply coupon")) {
      const parts = command.split(" ");
      const code = parts[2] || "";
      applyCoupon(code.toUpperCase());
      return;
    }
    if (showCheckout && cmd.includes("confirm")) {
      handleCheckout();
      return;
    }
    setIsProcessing(true);
    setIsTyping(true);
    try {
      sendCommandToBackend(command);
    } catch (error) {
      setIsProcessing(false);
      setIsTyping(false);
      pushNeo("An unexpected error occurred. Please try again.", {
        speakIt: true,
        useMenuHint: false,
      });
    }
  };

  const sendCommandToBackend = async (command) => {
    try {
      const response = await axios.post(
        `${API_BASE_URL}/api/voice-order`,
        { message: command, language: selectedLanguage },
        {
          headers: {
            "X-User-Id": currentUser,
            "X-User-Language": selectedLanguage,
            "Content-Type": "application/json",
          },
          timeout: 10000,
        }
      );
      setIsTyping(false);
      if (response.data.success) {
        const { reply, items, order_completed, meta } = response.data;
        if (items && items.length > 0) updateCartFromAI(items);
        setLatestAgentRaw(reply || "");
        if (order_completed) {
          setCart([]);
          pushNeo(reply, { speakIt: true, useMenuHint: false });
          localStorage.setItem("nb_has_ordered", "1");
        } else if (response.data.payment_gateway) {
          setShowCheckout(true);
          setIsProcessing(false);
        } else if (response.data.coupon_applied) {
          setShowCheckout(true);
          setIsProcessing(false);
        } else {
          pushNeo(reply, { speakIt: true, useMenuHint: true });
        }
        const lastThing = guessLastThing({
          lastUser: command,
          lastAgent: reply,
          items,
        });
        setRecKey(findPrimaryTag(lastThing));
        if (
          meta &&
          meta.unavailable_notes &&
          meta.unavailable_notes.length > 0
        ) {
          meta.unavailable_notes.forEach((note) => {
            setNotification({ message: note, type: "warning" });
          });
        }
      } else {
        pushNeo(
          response.data.reply || "I encountered a problem. Please try again.",
          {
            speakIt: true,
            useMenuHint: false,
          }
        );
      }
    } catch (error) {
      setIsTyping(false);
      let errorReply = "I encountered a problem. Please try again.";
      if (error.response) {
        if (error.response.status === 500)
          errorReply =
            "The server encountered an internal error. Please try again later.";
        else if (error.response.status === 404)
          errorReply =
            "The requested service was not found. Please check if the backend is running on port 5002.";
        else if (error.response.status === 403)
          errorReply = "Access denied. Please check your authentication.";
        else if (error.response.status === 0)
          errorReply = "Network error. Please check your internet connection.";
        else
          errorReply = `Server error: ${error.response.status}. Please try again.`;
      } else if (error.request) {
        errorReply =
          "No response from server. Please check if the backend is running on port 5002.";
      } else if (error.code === "ECONNABORTED") {
        errorReply =
          "Request timed out. The server may be too busy. Please try again later.";
      } else {
        errorReply = "Request setup error. Please try again.";
      }
      pushNeo(errorReply, { speakIt: true, useMenuHint: false });
    } finally {
      setIsProcessing(false);
    }
  };

  // CART OPS
  const updateCartFromAI = (items) => {
    setCart((prevCart) => {
      const newCart = [...prevCart];
      const stockUpdates = {};

      items.forEach((item) => {
        const product = products.find((p) => p.id === item.productId);
        if (!product) return;

        // Track stock updates
        if (!stockUpdates[item.productId]) {
          stockUpdates[item.productId] = 0;
        }

        const existingIndex = newCart.findIndex(
          (i) =>
            i.productId === item.productId &&
            (i.customizationSummary || "") === (item.customization || "")
        );

        const up = 0;
        const sub = calcLineSubtotal(product.price, item.quantity, up);

        if (existingIndex >= 0) {
          // Calculate quantity difference for stock update
          const qtyDiff = item.quantity - newCart[existingIndex].quantity;
          stockUpdates[item.productId] += qtyDiff;

          newCart[existingIndex] = {
            ...newCart[existingIndex],
            quantity: item.quantity,
            upcharges: up,
            customization: item.customization || "",
            customizationSummary: item.customization || "",
            subtotal: sub,
          };
        } else {
          // Adding new item
          stockUpdates[item.productId] += item.quantity;

          newCart.push({
            productId: item.productId,
            productName: item.productName || product.name,
            quantity: item.quantity,
            upcharges: up,
            customization: item.customization || "",
            customizationSummary: item.customization || "",
            subtotal: sub,
          });
        }
      });

      // Update product stock in real-time
      setProducts((prevProducts) =>
        prevProducts.map((p) => {
          if (stockUpdates[p.id]) {
            return { ...p, stock: Math.max(0, p.stock - stockUpdates[p.id]) };
          }
          return p;
        })
      );

      return newCart;
    });

    const last = items[items.length - 1];
    if (last?.productName) {
      setRecKey(findPrimaryTag(last.productName));
    }
  };

  const handleManualAddToCart = (productId) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;

    if (product.stock <= 0) {
      pushNeo(`${product.name} is out of stock.`, {
        speakIt: true,
        useMenuHint: false,
      });
      return;
    }

    if (product.options?.length) {
      const defaults = {};
      product.options.forEach((opt) => {
        if (opt.type === "single" && opt.values.length)
          defaults[opt.key] = opt.values[0].id;
        if (opt.type === "multi") defaults[opt.key] = [];
      });
      setCustomProduct(product);
      setSelections(defaults);
      setShowCustomize(true);
      setRecKey(findPrimaryTag(product.name));
      return;
    }

    setCart((prev) => {
      const existing = prev.find(
        (i) => i.productId === product.id && !i.customizationSummary
      );
      const newQty = existing ? existing.quantity + 1 : 1;
      const subtotal = calcLineSubtotal(product.price, newQty, 0);
      const line = {
        productId: product.id,
        productName: product.name,
        quantity: newQty,
        upcharges: 0,
        customization: "",
        customizationSummary: "",
        subtotal,
      };
      if (existing) {
        return prev.map((i) =>
          i.productId === product.id && !i.customizationSummary ? line : i
        );
      }
      return [...prev, line];
    });

    // Update stock in real-time
    setProducts((prev) =>
      prev.map((p) =>
        p.id === product.id ? { ...p, stock: Math.max(0, p.stock - 1) } : p
      )
    );

    const reply = crispify(`Added 1 ${product.name}.`);
    setConversationLog((p) => [...p, { role: "neo", text: reply }]);
    speakReply(reply);
    setRecKey(findPrimaryTag(product.name));
  };

  const handleUpdateQuantity = (productId, newQuantity) => {
    if (newQuantity < 1) return;

    // Find the current item to calculate stock difference
    const currentItem = cart.find((item) => item.productId === productId);
    if (!currentItem) return;

    const quantityDifference = newQuantity - currentItem.quantity;

    setCart((prev) =>
      prev.map((item) => {
        if (item.productId === productId) {
          const product = products.find((p) => p.id === productId);
          const base = product ? product.price : 0;
          const newSubtotal = calcLineSubtotal(
            base,
            newQuantity,
            item.upcharges || 0
          );
          return { ...item, quantity: newQuantity, subtotal: newSubtotal };
        }
        return item;
      })
    );

    // Update stock in real-time
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId) {
          return { ...p, stock: Math.max(0, p.stock - quantityDifference) };
        }
        return p;
      })
    );
  };

  const handleRemoveItem = (productId) => {
    const item = cart.find((i) => i.productId === productId);
    if (!item) return;

    setCart((prev) =>
      prev.filter((cartItem) => cartItem.productId !== productId)
    );

    // Return stock when item is removed
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId ? { ...p, stock: p.stock + item.quantity } : p
      )
    );

    const reply = crispify(`I've removed ${item.productName}.`);
    setConversationLog((prev) => [...prev, { role: "neo", text: reply }]);
    speakReply(reply);
  };

  const handleClearCart = () => {
    // Return all items to stock before clearing cart
    cart.forEach((item) => {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === item.productId ? { ...p, stock: p.stock + item.quantity } : p
        )
      );
    });

    setCart([]);
    setShowClearCartConfirm(false);
    const reply = crispify("I've cleared your cart.");
    setConversationLog((prev) => [...prev, { role: "neo", text: reply }]);
    speakReply(reply);
  };

  // Checkout
  const handleCheckout = () => {
    setCart([]);
    setShowCheckout(false);
    setAppliedCoupon(null);
    setSelectedOffer(null);
    setDiscountAmount(0);
    setTaxAmount(0);
    localStorage.setItem("nb_has_ordered", "1");
    const orderId = Math.floor(Math.random() * 1000);
    const confirmationMessage = `Your order is confirmed. Order #${orderId}. Enjoy your meal!`;
    const reply = crispify(confirmationMessage);
    setConversationLog((prev) => [...prev, { role: "neo", text: reply }]);
    speakReply(reply);
  };

  // Coupons
  const applyCoupon = (code) => {
    if (!code) return;
    const coupon = availableCoupons.find((c) => c.code === code);
    if (!coupon) {
      pushNeo(`Coupon code ${code} is invalid.`, {
        speakIt: true,
        useMenuHint: false,
      });
      return;
    }
    setAppliedCoupon(coupon);
    setSelectedOffer(null);
    const ctxLines = cart.map((i) => {
      const p = products.find((pp) => pp.id === i.productId);
      const price = p ? p.price : 0;
      return {
        subtotal: calcLineSubtotal(price, i.quantity, i.upcharges || 0),
      };
    });
    const { subtotal } = calcPricing({
      lines: ctxLines,
      taxRate,
      deliveryFee: 0,
      discountPct: 0,
    });
    const discount = subtotal * (coupon.discount || 0);
    const tax = (subtotal - discount) * taxRate;
    setDiscountAmount(discount);
    setTaxAmount(tax);
    pushNeo(`Coupon ${code} applied. You saved ₹${discount.toFixed(2)}.`, {
      speakIt: true,
      useMenuHint: false,
    });
  };

  // Suggestions & rec chips
  const handleSuggestionClick = (s) => {
    userTurnsSinceHintRef.current += 1;
    setConversationLog((prev) => [...prev, { role: "user", text: s }]);
    processVoiceCommand(s);
  };

  const handleRecClick = (cmd) => {
    userTurnsSinceHintRef.current += 1;
    setConversationLog((prev) => [...prev, { role: "user", text: cmd }]);
    processVoiceCommand(cmd);
  };

  // PRICING CONTEXT
  const buildPricingContext = useCallback(() => {
    const lower = (s) => (s || "").toLowerCase();
    const lines = cart.map((i) => {
      const p = products.find((pp) => pp.id === i.productId);
      const price = p ? p.price : 0;
      const subtotal = calcLineSubtotal(price, i.quantity, i.upcharges || 0);
      return {
        productId: i.productId,
        name: p?.name || i.productName,
        qty: i.quantity,
        subtotal,
      };
    });
    const totalQty = cart.reduce((s, i) => s + i.quantity, 0);
    const names = lines.map((l) => lower(l.name));
    const cartHas = (term) => names.some((n) => n.includes(lower(term)));
    const isNewUser = !localStorage.getItem("nb_has_ordered");
    return { lines, totalQty, cartHas, isNewUser };
  }, [cart, products]);

  const bestOffer = useCallback(
    (ctx) =>
      offers
        .filter((o) => o.guard(ctx))
        .sort((a, b) => b.discountPct - a.discountPct)[0] || null,
    [offers]
  );

  const ctx = buildPricingContext();
  const autoOffer = bestOffer(ctx);
  const effectiveOffer = appliedCoupon ? null : selectedOffer || autoOffer;
  const effectiveDiscountPct = appliedCoupon
    ? normalizedDiscountPct(appliedCoupon)
    : normalizedDiscountPct(effectiveOffer);
  const pricing = calcPricing({
    lines: ctx.lines,
    taxRate,
    deliveryFee,
    discountPct: effectiveDiscountPct || 0,
  });
  const cartTotal = pricing.subtotal;
  const totalAfterDiscount = pricing.subtotal - pricing.discount;
  const totalWithTax = pricing.total;

  // ETA
  const estimatedPrepTime = cart.reduce((maxTime, item) => {
    const product = products.find((p) => p.id === item.productId);
    return product ? Math.max(maxTime, product.prepTime) : maxTime;
  }, 0);

  useEffect(() => {
    const fee = (address.area || "").toLowerCase().includes("prime") ? 30 : 40;
    setDeliveryFee(fee);
  }, [address.area]);

  // AUDIO INIT
  useEffect(() => {
    const savedVoiceMuted = localStorage.getItem("voiceMuted");
    if (savedVoiceMuted !== null) setVoiceMuted(JSON.parse(savedVoiceMuted));
    if (!isAudioReady) {
      setNotification({
        message: "Initializing audio system...",
        type: "info",
      });
    } else if (audioError) {
      setNotification({
        message: `Audio error: ${audioError.message || "Unknown error"}`,
        type: "error",
      });
    } else if (selectedVoice) {
      if (!voiceMuted)
        speak("Welcome to Neo Bistro. How can I help you today?");
    }
  }, [isAudioReady, audioError, selectedVoice, voiceMuted, speak]);

  const testVoiceOutput = useCallback(async () => {
    try {
      setNotification({ message: "Testing voice output...", type: "info" });
      await speak(
        "This is a test of the voice output system. If you can hear this message, the audio is working correctly."
      );
      setNotification({
        message: "Voice test completed successfully!",
        type: "success",
      });
    } catch (error) {
      setNotification({
        message: `Voice test failed: ${error.message || "Unknown error"}`,
        type: "error",
      });
    }
  }, [speak]);

  // RENDER
  return (
    <div className={`app ${theme}`}>
      {/* Welcome Screen */}
      {showWelcome && (
        <div className={`welcome-screen ${theme}`}>
          <div className="welcome-content">
            <div className="welcome-logo">
              <Zap size={60} />
              <h1>Neo-Bistro AI</h1>
            </div>
            <div className="welcome-text">
              <p>Initializing your futuristic dining experience...</p>
              <div className="welcome-loader">
                <div className="loader-dot"></div>
                <div className="loader-dot"></div>
                <div className="loader-dot"></div>
              </div>
              <div className="audio-setup-instructions">
                <h3>Audio Setup</h3>
                <p>Ensure your speakers are on and not muted.</p>
                <button
                  className="test-voice-btn"
                  onClick={testVoiceOutput}
                  disabled={!isAudioReady}
                >
                  {!isAudioReady
                    ? "Initializing Audio..."
                    : "Test Voice Output"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main */}
      <div className="app-container">
        {/* Sidebar Toggle Button */}
        <button
          className="sidebar-toggle"
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
        >
          {isSidebarOpen ? <XCircle size={24} /> : <Menu size={24} />}
        </button>

        {/* Sidebar */}
        <div className={`sidebar ${isSidebarOpen ? "open" : ""}`}>
          <div className="sidebar-header">
            <div className="logo-section">
              <Zap className="logo-icon" size={24} />
              <div>
                <h1>Neo-Bistro AI</h1>
                <p>AI Voice Powered Ordering</p>
              </div>
            </div>
          </div>

          <div className="sidebar-content">
            {/* Products Section */}
            <div className={`products-section ${theme}`}>
              <div className="section-header">
                <h2>Available Products</h2>
                <div className="section-decoration">
                  <Sparkles size={16} />
                </div>
              </div>
              <div className="products-grid">
                {products.map((p) => (
                  <div
                    key={p.id}
                    className={`product-card ${theme} ${
                      p.stock <= 0 ? "disabled" : ""
                    }`}
                    onClick={() =>
                      p.stock > 0 ? handleManualAddToCart(p.id) : null
                    }
                  >
                    {p.popular && (
                      <div className="popular-badge">
                        <Star size={10} /> Popular
                      </div>
                    )}
                    <div className="product-emoji">{p.image}</div>
                    <h3>{p.name}</h3>
                    <p className="product-description">{p.description}</p>
                    <div className="product-meta">
                      <div className="product-price">₹{p.price.toFixed(2)}</div>
                      <div className="product-prep-time">
                        <Clock size={12} /> {p.prepTime} min
                      </div>
                    </div>
                    <div className="product-tags">
                      {p.tags.map((tag, i) => (
                        <span key={i} className="product-tag">
                          {tag}
                        </span>
                      ))}
                      <span
                        className={`product-tag ${p.stock > 0 ? "in" : "out"}`}
                      >
                        {p.stock > 0 ? `${p.stock} left` : "Out of stock"}
                      </span>
                    </div>
                    <button className="add-btn" disabled={p.stock <= 0}>
                      <Plus size={14} />{" "}
                      {p.options?.length ? "Customize" : "Add"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Cart Section */}
            <div className={`cart-section ${theme}`}>
              <div className="section-header">
                <h2>Your Order</h2>
                <div className="section-decoration">
                  <ShoppingCart size={16} />
                </div>
              </div>
              {cart.length === 0 ? (
                <div className="empty-cart">
                  <div className="empty-cart-icon">
                    <ShoppingCart size={40} />
                  </div>
                  <p>Your cart is empty.</p>
                  <p>Add items from the menu or use voice commands.</p>
                </div>
              ) : (
                <div className="cart-content">
                  {cart.map((item, idx) => (
                    <div key={idx} className={`cart-item ${theme}`}>
                      <span>{item.productName}</span>
                      {(item.customizationSummary || item.customization) && (
                        <span className="item-customization">
                          {item.customizationSummary ||
                            String(item.customization)}
                        </span>
                      )}
                      <div className="quantity-controls">
                        <button
                          className="quantity-btn"
                          onClick={() =>
                            handleUpdateQuantity(
                              item.productId,
                              item.quantity - 1
                            )
                          }
                          disabled={item.quantity <= 1}
                        >
                          <Minus size={12} />
                        </button>
                        <span className="item-quantity">{item.quantity}</span>
                        <button
                          className="quantity-btn"
                          onClick={() =>
                            handleUpdateQuantity(
                              item.productId,
                              item.quantity + 1
                            )
                          }
                        >
                          <Plus size={12} />
                        </button>
                        <button
                          className="remove-btn"
                          onClick={() => handleRemoveItem(item.productId)}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                      <span>₹{item.subtotal.toFixed(2)}</span>
                    </div>
                  ))}
                  <div className={`cart-total ${theme}`}>
                    <strong>Total: ₹{cartTotal.toFixed(2)}</strong>
                  </div>
                  {estimatedPrepTime > 0 && (
                    <div className={`cart-prep-time ${theme}`}>
                      <Clock size={14} /> Estimated prep time:{" "}
                      {estimatedPrepTime} minutes
                    </div>
                  )}
                  <div className="cart-actions">
                    <button
                      className={`clear-cart-btn ${theme}`}
                      onClick={() => setShowClearCartConfirm(true)}
                    >
                      Clear Cart
                    </button>
                    <button
                      className={`checkout-btn ${theme}`}
                      onClick={() => setShowCheckout(true)}
                    >
                      <ShoppingCart size={14} /> Checkout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="main-chat-area">
          {/* Header */}
          <header className={`chat-header ${theme}`}>
            <div className="header-content">
              <div className="logo-section">
                <Zap className="logo-icon" size={24} />
                <div>
                  <h1>Neo-Bistro AI</h1>
                  <p>AI Voice Powered Ordering</p>
                </div>
              </div>
            </div>
            <div className="header-controls">
              <div className={`api-status ${apiStatus}`}>
                <span className={`status-indicator ${apiStatus}`}></span>
                <span>API: {apiStatus}</span>
                {apiError && <span className="api-error"> - {apiError}</span>}
              </div>

              {/* Mode Toggles */}
              <div className="mode-controls">
                <div className="mode-toggle-group">
                  <span className="mode-label">Input:</span>
                  <button
                    className={`mode-toggle-btn ${
                      inputMode === "voice" ? "active" : ""
                    }`}
                    onClick={() =>
                      setInputMode(inputMode === "voice" ? "both" : "voice")
                    }
                    title="Voice Input Mode"
                  >
                    <Mic size={16} />
                  </button>
                  <button
                    className={`mode-toggle-btn ${
                      inputMode === "text" ? "active" : ""
                    }`}
                    onClick={() =>
                      setInputMode(inputMode === "text" ? "both" : "text")
                    }
                    title="Text Input Mode"
                  >
                    <Keyboard size={16} />
                  </button>
                </div>

                <div className="mode-toggle-group">
                  <span className="mode-label">Output:</span>
                  <button
                    className={`mode-toggle-btn ${
                      outputMode === "voice" ? "active" : ""
                    }`}
                    onClick={() =>
                      setOutputMode(outputMode === "voice" ? "both" : "voice")
                    }
                    title="Voice Output Mode"
                  >
                    <Volume2 size={16} />
                  </button>
                  <button
                    className={`mode-toggle-btn ${
                      outputMode === "text" ? "active" : ""
                    }`}
                    onClick={() =>
                      setOutputMode(outputMode === "text" ? "both" : "text")
                    }
                    title="Text Output Mode"
                  >
                    <MessageSquare size={16} />
                  </button>
                </div>
              </div>

              {!speechRecognitionSupported && (
                <div className="speech-warning">
                  <span className="warning-icon">⚠️</span>
                  <span>Speech not supported</span>
                </div>
              )}
              {!speechPermissionGranted && (
                <div className="speech-warning">
                  <span className="warning-icon">🎤</span>
                  <span>Microphone denied</span>
                </div>
              )}
              {voiceMuted ? (
                <div className="voice-status muted">
                  <VolumeX size={16} />
                  <span>Voice Muted</span>
                </div>
              ) : (
                <div className="voice-status active">
                  <Volume2 size={16} />
                  <span>Voice Active</span>
                </div>
              )}
              {languageLoaded && (
                <LanguageSelector
                  selectedLanguage={selectedLanguage}
                  onLanguageChange={setSelectedLanguage}
                  theme={theme}
                />
              )}
              <select
                className={`voice-dropdown ${theme}`}
                value={selectedVoice?.name || ""}
                onChange={(e) => setSelectedVoice(e.target.value)}
                disabled={audioAvailableVoices.length === 0 || isSpeaking}
              >
                {audioAvailableVoices.length > 0 ? (
                  audioAvailableVoices.map((v, i) => (
                    <option key={i} value={v.name}>
                      {v.name.replace("Google", "").trim()}
                    </option>
                  ))
                ) : (
                  <option>Loading Voices...</option>
                )}
              </select>
              <select
                className={`theme-toggle ${theme}`}
                value={theme}
                onChange={(e) => setTheme(e.target.value)}
                disabled={isSpeaking}
              >
                <option value="modern">🍊 Modern</option>
                <option value="neon">🧬 Neon</option>
                <option value="dark">🌙 Dark</option>
              </select>
            </div>
          </header>

          {/* Progress */}
          <div className={`progress-indicator ${theme}`}>
            <div
              className={`progress-step ${
                activeStep >= 1 ? "active" : ""
              } ${theme}`}
              onClick={() => setActiveStep(1)}
            >
              <div className="step-number">1</div>
              <div className="step-label">Menu</div>
            </div>
            <div
              className={`progress-line ${
                activeStep >= 2 ? "active" : ""
              } ${theme}`}
            ></div>
            <div
              className={`progress-step ${
                activeStep >= 2 ? "active" : ""
              } ${theme}`}
              onClick={() => setActiveStep(2)}
            >
              <div className="step-number">2</div>
              <div className="step-label">Cart</div>
            </div>
            <div
              className={`progress-line ${
                activeStep >= 3 ? "active" : ""
              } ${theme}`}
            ></div>
            <div
              className={`progress-step ${
                activeStep >= 3 ? "active" : ""
              } ${theme}`}
              onClick={() => setActiveStep(3)}
            >
              <div className="step-number">3</div>
              <div className="step-label">Checkout</div>
            </div>
          </div>

          {/* Chat Area */}
          <div className={`chat-panel ${theme}`}>
            <div className="chat-log-container" ref={chatLogRef}>
              {conversationLog.map((entry, index) => (
                <div
                  key={index}
                  className={`chat-bubble ${entry.role} ${theme}`}
                >
                  {entry.text}
                </div>
              ))}
              {isTyping && (
                <div className={`chat-bubble neo ${theme} typing-indicator`}>
                  <div className="typing-dots">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              )}
            </div>

            {/* Chat Input */}
            <div className="chat-input-container">
              <div className="chat-input-wrapper">
                {(inputMode === "text" || inputMode === "both") && (
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendText();
                      }
                    }}
                    placeholder="Type your message..."
                    className="chat-input"
                    disabled={isProcessing || isSpeaking}
                  />
                )}

                {(inputMode === "voice" || inputMode === "both") && (
                  <button
                    onClick={toggleListening}
                    className={`voice-button ${
                      listening ? "listening" : ""
                    } ${theme}`}
                    disabled={
                      isProcessing ||
                      isSpeaking ||
                      !speechRecognitionSupported ||
                      !speechPermissionGranted
                    }
                    title="Voice Input"
                  >
                    {listening ? <MicOff size={20} /> : <Mic size={20} />}
                  </button>
                )}

                {(inputMode === "text" || inputMode === "both") && (
                  <button
                    onClick={handleSendText}
                    className="send-button"
                    disabled={
                      isProcessing || isSpeaking || inputText.trim() === ""
                    }
                    title="Send Message"
                  >
                    <Send size={18} />
                  </button>
                )}
              </div>

              {/* Suggestions */}
              <div className={`suggestions ${theme}`}>
                <p className="suggestions-title">Try saying:</p>
                <div className="suggestions-list">
                  {[
                    "I'd like two pizzas",
                    "Add a burger and fries to my order",
                    "Apply coupon SAVE10",
                    "Show me my cart",
                    "Checkout my order",
                  ].map((suggestion, i) => (
                    <div
                      key={i}
                      className="suggestion-chip"
                      onClick={() => handleSuggestionClick(suggestion)}
                    >
                      {suggestion}
                    </div>
                  ))}
                </div>
              </div>

              {/* Chat Actions */}
              <div className="chat-actions">
                <button
                  className="chat-action-btn"
                  onClick={clearConversation}
                  title="Clear Conversation"
                >
                  <Trash size={16} /> Clear
                </button>
                <button
                  className="chat-action-btn"
                  onClick={downloadConversation}
                  title="Download Conversation"
                >
                  <Download size={16} /> Download
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ------------------ CUSTOMIZE MODAL ------------------ */}
      {showCustomize && customProduct && (
        <div
          className={`modal-overlay ${theme}`}
          onClick={() => setShowCustomize(false)}
        >
          <div
            className={`modal ${theme}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close-btn"
              onClick={() => setShowCustomize(false)}
            >
              <X size={18} />
            </button>
            <h3>Customize {customProduct.name}</h3>
            <div className="customize-body">
              {customProduct.options?.map((opt) => (
                <div key={opt.key} className="option-group">
                  <div className="option-label">{opt.label}</div>
                  <div className="option-row">
                    {opt.type === "single" &&
                      opt.values.map((v) => (
                        <label key={v.id} className="option-chip">
                          <input
                            type="radio"
                            name={opt.key}
                            checked={selections[opt.key] === v.id}
                            onChange={() =>
                              setSelections((s) => ({ ...s, [opt.key]: v.id }))
                            }
                          />
                          <span>
                            {v.label}
                            {v.upcharge ? ` (+₹${v.upcharge})` : ""}
                          </span>
                        </label>
                      ))}
                    {opt.type === "multi" &&
                      opt.values.map((v) => {
                        const arr = selections[opt.key] || [];
                        const on = arr.includes(v.id);
                        return (
                          <label
                            key={v.id}
                            className={`option-chip ${on ? "on" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={on}
                              onChange={(e) => {
                                setSelections((s) => {
                                  const cur = s[opt.key] || [];
                                  let next = cur;
                                  if (e.target.checked) {
                                    next = [...cur, v.id];
                                  } else {
                                    next = cur.filter((id) => id !== v.id);
                                  }
                                  return { ...s, [opt.key]: next };
                                });
                              }}
                            />
                            <span>
                              {v.label}
                              {v.upcharge ? ` (+₹${v.upcharge})` : ""}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
            <div className="modal-total" style={{ marginTop: 10 }}>
              {(() => {
                const up = computeUpcharges(customProduct, selections);
                const total = calcLineSubtotal(customProduct.price, 1, up);
                return (
                  <>
                    <div>Base: ₹{customProduct.price.toFixed(2)}</div>
                    <div>Upcharges: ₹{up.toFixed(2)}</div>
                    <strong>Line Total: ₹{total.toFixed(2)}</strong>
                  </>
                );
              })()}
            </div>
            <div className="modal-actions">
              <button
                className={`cancel-btn ${theme}`}
                onClick={() => setShowCustomize(false)}
              >
                Cancel
              </button>
              <button
                className={`confirm-btn ${theme}`}
                onClick={() => {
                  const up = computeUpcharges(customProduct, selections);
                  const summary = summarizeSelections(
                    customProduct,
                    selections
                  );
                  if (customProduct.stock <= 0) {
                    pushNeo(`${customProduct.name} is out of stock.`, {
                      speakIt: true,
                      useMenuHint: false,
                    });
                    return;
                  }
                  setCart((prev) => {
                    const existing = prev.find(
                      (i) =>
                        i.productId === customProduct.id &&
                        i.customizationSummary === summary
                    );
                    if (existing) {
                      const newQty = existing.quantity + 1;
                      const newSubtotal = calcLineSubtotal(
                        customProduct.price,
                        newQty,
                        up
                      );
                      return prev.map((i) =>
                        i.productId === customProduct.id &&
                        i.customizationSummary === summary
                          ? {
                              ...i,
                              quantity: newQty,
                              upcharges: up,
                              subtotal: newSubtotal,
                            }
                          : i
                      );
                    }
                    const subtotal = calcLineSubtotal(
                      customProduct.price,
                      1,
                      up
                    );
                    return [
                      ...prev,
                      {
                        productId: customProduct.id,
                        productName: customProduct.name,
                        quantity: 1,
                        upcharges: up,
                        customization: selections,
                        customizationSummary: summary,
                        subtotal,
                      },
                    ];
                  });
                  setProducts((prev) =>
                    prev.map((p) =>
                      p.id === customProduct.id
                        ? { ...p, stock: Math.max(0, p.stock - 1) }
                        : p
                    )
                  );
                  const reply = crispify(
                    `Added 1 ${customProduct.name}${
                      summary ? ` (${summary})` : ""
                    }.`
                  );
                  setConversationLog((p) => [
                    ...p,
                    { role: "neo", text: reply },
                  ]);
                  speakReply(reply);
                  setRecKey(findPrimaryTag(customProduct.name));
                  setShowCustomize(false);
                }}
              >
                Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------ CHECKOUT MODAL ------------------ */}
      {showCheckout && (
        <div
          className={`modal-overlay ${theme}`}
          onClick={() => setShowCheckout(false)}
        >
          <div
            className={`modal ${theme}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close-btn"
              onClick={() => setShowCheckout(false)}
            >
              <X size={18} />
            </button>
            <h3>Confirm Order</h3>
            <ul>
              {cart.map((item, idx) => (
                <li key={idx}>
                  <span>
                    {item.quantity} x {item.productName}
                  </span>
                  {(item.customizationSummary || item.customization) && (
                    <span className="item-customization">
                      ({item.customizationSummary || String(item.customization)}
                      )
                    </span>
                  )}
                  <span>₹{item.subtotal.toFixed(2)}</span>
                </li>
              ))}
            </ul>
            <h4 style={{ marginTop: 10 }}>Delivery Address</h4>
            <div className="address-grid">
              <input
                placeholder="Name"
                value={address.name}
                onChange={(e) =>
                  setAddress({ ...address, name: e.target.value })
                }
              />
              <input
                placeholder="Phone"
                value={address.phone}
                onChange={(e) =>
                  setAddress({ ...address, phone: e.target.value })
                }
              />
              <input
                placeholder="Street"
                value={address.street}
                onChange={(e) =>
                  setAddress({ ...address, street: e.target.value })
                }
              />
              <input
                placeholder="Area"
                value={address.area}
                onChange={(e) =>
                  setAddress({ ...address, area: e.target.value })
                }
              />
              <input
                placeholder="City"
                value={address.city}
                onChange={(e) =>
                  setAddress({ ...address, city: e.target.value })
                }
              />
              <input
                placeholder="PIN"
                value={address.pin}
                onChange={(e) =>
                  setAddress({ ...address, pin: e.target.value })
                }
              />
            </div>
            <div className="modal-total">
              <strong>Subtotal: ₹{cartTotal.toFixed(2)}</strong>
              {!appliedCoupon && effectiveOffer && (
                <div className="modal-offer">
                  Offer ({effectiveOffer.id} – {effectiveOffer.label}): -₹
                  {pricing.discount.toFixed(2)}
                </div>
              )}
              {appliedCoupon && (
                <div className="modal-discount">
                  Coupon ({appliedCoupon.code}): -₹
                  {(pricing.subtotal * (appliedCoupon.discount || 0)).toFixed(
                    2
                  )}
                </div>
              )}
              <div className="modal-fee">
                Delivery Fee: ₹{pricing.deliveryFee.toFixed(2)}
              </div>
              <div className="modal-tax">Tax: ₹{pricing.tax.toFixed(2)}</div>
              <strong>Total: ₹{pricing.total.toFixed(2)}</strong>
            </div>
            {estimatedPrepTime > 0 && (
              <div className={`modal-prep-time ${theme}`}>
                <Clock size={14} /> Estimated prep time: {estimatedPrepTime}{" "}
                minutes
                <div style={{ opacity: 0.8, fontSize: 13, marginTop: 4 }}>
                  ETA: {estimatedPrepTime + 15}–{estimatedPrepTime + 30} min
                </div>
              </div>
            )}

            {/* Best Offer Section */}
            {!appliedCoupon && (
              <div
                className="best-offer-section"
                style={{ marginTop: 16, marginBottom: 8 }}
              >
                <div
                  className="best-offer-header"
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 8,
                  }}
                >
                  <h4 style={{ margin: 0 }}>Best Available Offer</h4>
                  {effectiveOffer ? (
                    <button
                      className="coupon-btn best-offer-btn"
                      onClick={() => setSelectedOffer(effectiveOffer)}
                      style={{
                        background: "var(--primary-orange)",
                        color: "white",
                        border: "none",
                        padding: "6px 12px",
                        borderRadius: "4px",
                        fontWeight: "600",
                        cursor: "pointer",
                      }}
                    >
                      Apply Best Offer
                    </button>
                  ) : (
                    <span
                      style={{
                        color: "var(--text-secondary)",
                        fontSize: "0.9rem",
                      }}
                    >
                      No offers available
                    </span>
                  )}
                </div>
                {effectiveOffer && (
                  <div
                    className="best-offer-details"
                    style={{
                      padding: "10px",
                      backgroundColor: "rgba(255, 107, 53, 0.1)",
                      borderRadius: "6px",
                      border: "1px solid var(--primary-orange)",
                      marginBottom: "12px",
                    }}
                  >
                    <div style={{ fontWeight: "600", marginBottom: "4px" }}>
                      {effectiveOffer.id} – {effectiveOffer.label}
                    </div>
                    <div>
                      Save: ₹{pricing.discount.toFixed(2)} (
                      {(effectiveOffer.discountPct * 100).toFixed(0)}% off)
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Available Coupons Section */}
            {!appliedCoupon && availableCoupons.length > 0 && (
              <div className="coupon-section" style={{ marginTop: 16 }}>
                <h4 style={{ marginBottom: 12 }}>Available Coupons</h4>
                <div
                  className="coupon-list"
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  {availableCoupons.map((coupon) => (
                    <div
                      key={coupon.code}
                      className="coupon-item"
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "10px",
                        border: "1px solid var(--border-medium)",
                        borderRadius: "6px",
                        backgroundColor: "#f8f9fa",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: "600" }}>{coupon.code}</div>
                        <div
                          style={{
                            fontSize: "0.9rem",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {(coupon.discount * 100).toFixed(0)}% off
                        </div>
                      </div>
                      <button
                        className="coupon-btn"
                        onClick={() => applyCoupon(coupon.code)}
                        disabled={!!selectedOffer}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "4px",
                          border: "1px solid var(--primary-orange)",
                          background: "white",
                          color: "var(--primary-orange)",
                          fontWeight: "600",
                          cursor: selectedOffer ? "not-allowed" : "pointer",
                        }}
                      >
                        Apply
                      </button>
                    </div>
                  ))}
                </div>
                {selectedOffer && (
                  <div
                    style={{
                      fontSize: 12,
                      opacity: 0.8,
                      marginTop: 8,
                      color: "var(--text-secondary)",
                    }}
                  >
                    Remove the applied offer to use a coupon.
                  </div>
                )}
              </div>
            )}

            {appliedCoupon && (
              <div
                className="applied-coupon"
                style={{
                  marginTop: 16,
                  padding: "10px",
                  backgroundColor: "rgba(40, 167, 69, 0.1)",
                  borderRadius: "6px",
                  border: "1px solid var(--success)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div>
                  <div style={{ fontWeight: "600" }}>
                    Coupon Applied: {appliedCoupon.code}
                  </div>
                  <div style={{ fontSize: "0.9rem" }}>
                    You saved ₹
                    {(pricing.subtotal * (appliedCoupon.discount || 0)).toFixed(
                      2
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setAppliedCoupon(null)}
                  style={{
                    background: "none",
                    border: "none",
                    color: "var(--danger)",
                    cursor: "pointer",
                    fontSize: "0.9rem",
                  }}
                >
                  Remove
                </button>
              </div>
            )}

            <div className="modal-actions">
              <button
                className={`cancel-btn ${theme}`}
                onClick={() => setShowCheckout(false)}
              >
                Cancel
              </button>
              <button
                className={`confirm-btn ${theme}`}
                onClick={handleCheckout}
              >
                Confirm Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clear cart confirm */}
      {showClearCartConfirm && (
        <div
          className={`modal-overlay ${theme}`}
          onClick={() => setShowClearCartConfirm(false)}
        >
          <div
            className={`modal ${theme}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close-btn"
              onClick={() => setShowClearCartConfirm(false)}
            >
              <X size={18} />
            </button>
            <h3>Clear Cart</h3>
            <p>Are you sure you want to remove all items from your cart?</p>
            <div className="modal-actions">
              <button
                className={`cancel-btn ${theme}`}
                onClick={() => setShowClearCartConfirm(false)}
              >
                Cancel
              </button>
              <button
                className={`confirm-btn ${theme}`}
                onClick={handleClearCart}
              >
                Clear Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Toast */}
      {notification && (
        <div className={`notification ${notification.type}`}>
          {notification.message}
          <button onClick={() => setNotification(null)}>×</button>
        </div>
      )}
    </div>
  );
}

// Mount with Vite
createRoot(document.getElementById("root")).render(<App />);
export default App;
