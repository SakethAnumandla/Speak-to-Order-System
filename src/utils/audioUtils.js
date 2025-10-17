// Audio utilities for handling voice output

/**
 * Initializes the audio system and returns the audio context
 * @returns {Promise<AudioContext>} The initialized audio context
 */
export const initializeAudio = async () => {
  try {
    // Create audio context if it doesn't exist
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      throw new Error('Web Audio API is not supported in this browser');
    }

    const audioContext = new AudioContext();
    
    // Resume audio context (required by many browsers)
    if (audioContext.state === 'suspended') {
      await audioContext.resume();
    }

    console.log('🔊 Audio context initialized');
    return audioContext;
  } catch (error) {
    console.error('❌ Failed to initialize audio:', error);
    throw error;
  }
};

/**
 * Gets the list of available voices
 * @returns {Promise<SpeechSynthesisVoice[]>} Array of available voices
 */
export const getVoices = () => {
  return new Promise((resolve) => {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      resolve(voices);
      return;
    }

    // If no voices, wait for voiceschanged event
    const onVoicesChanged = () => {
      const availableVoices = window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = null; // Remove the event listener
      resolve(availableVoices);
    };

    window.speechSynthesis.onvoiceschanged = onVoicesChanged;
  });
};

/**
 * Selects the best available voice
 * @param {SpeechSynthesisVoice[]} voices - Array of available voices
 * @returns {SpeechSynthesisVoice} The selected voice
 */
export const selectBestVoice = (voices) => {
  if (!voices || voices.length === 0) {
    throw new Error('No voices available');
  }

  // Prefer natural-sounding voices
  const preferredVoices = [
    // Windows
    'Microsoft David - English (United States)',
    'Microsoft Zira - English (United States)',
    // macOS
    'Samantha',
    'Alex',
    'Google US English',
    // Linux
    'Google UK English Female',
    'Google UK English Male',
    // Fallback to any English voice
    'en-',
  ];

  // Try to find a preferred voice
  for (const voice of voices) {
    if (preferredVoices.some(pref => voice.name.includes(pref))) {
      return voice;
    }
  }

  // Fallback to first available voice
  return voices[0];
};

/**
 * Speaks the given text using the Web Speech API
 * @param {string} text - The text to speak
 * @param {object} options - Options for speech
 * @param {number} [options.volume=1.0] - Volume (0.0 to 1.0)
 * @param {number} [options.rate=0.9] - Speech rate (0.1 to 10)
 * @param {number} [options.pitch=1.0] - Pitch (0.1 to 2)
 * @param {string} [options.lang='en-US'] - Language code
 * @returns {Promise<void>}
 */
export const speak = async (text, options = {}) => {
  if (!text || !window.speechSynthesis) {
    throw new Error('Speech synthesis not available');
  }

  const {
    volume = 1.0,
    rate = 0.9,
    pitch = 1.0,
    lang = 'en-US',
  } = options;

  // Cancel any ongoing speech
  window.speechSynthesis.cancel();

  // Get available voices
  const voices = await getVoices();
  const voice = selectBestVoice(voices);

  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Configure utterance
    utterance.volume = Math.max(0, Math.min(1, volume));
    utterance.rate = Math.max(0.1, Math.min(10, rate));
    utterance.pitch = Math.max(0.1, Math.min(2, pitch));
    utterance.lang = lang;
    utterance.voice = voice;

    // Set up event handlers
    utterance.onend = () => {
      console.log('✅ Speech ended');
      resolve();
    };

    utterance.onerror = (event) => {
      console.error('❌ Speech error:', event);
      reject(new Error(`Speech synthesis failed: ${event.error}`));
    };

    // Start speaking
    try {
      console.log(`🔊 Speaking: "${text}" with voice:`, voice.name);
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      console.error('❌ Failed to start speech synthesis:', error);
      reject(error);
    }
  });
};
