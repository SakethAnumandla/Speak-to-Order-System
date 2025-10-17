import { useState, useEffect, useCallback } from 'react';
import { 
  initializeAudio, 
  speak as speakUtil, 
  getVoices, 
  selectBestVoice 
} from '../utils/audioUtils';

/**
 * Custom hook for managing audio functionality
 * @returns {object} Audio state and methods
 */
const useAudio = () => {
  const [isAudioReady, setIsAudioReady] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState(null);
  const [audioContext, setAudioContext] = useState(null);
  const [selectedVoice, setSelectedVoice] = useState(null);
  const [availableVoices, setAvailableVoices] = useState([]);

  // Initialize audio system on mount
  useEffect(() => {
    let isMounted = true;
    let context = null;

    const init = async () => {
      try {
        // Initialize audio context
        context = await initializeAudio();
        if (!isMounted) return;
        
        // Load voices
        const voices = await getVoices();
        if (!isMounted) return;
        
        const bestVoice = selectBestVoice(voices);
        
        setAudioContext(context);
        setAvailableVoices(voices);
        setSelectedVoice(bestVoice);
        setIsAudioReady(true);
        
        console.log('🎵 Audio system ready with voice:', bestVoice?.name);
      } catch (err) {
        console.error('❌ Audio initialization error:', err);
        if (isMounted) {
          setError({
            message: 'Audio initialization failed',
            details: err.message
          });
        }
      }
    };

    init();

    // Cleanup
    return () => {
      isMounted = false;
      if (context && context.state !== 'closed') {
        context.close().catch(console.error);
      }
    };
  }, []);

  /**
   * Speaks the given text
   * @param {string} text - Text to speak
   * @param {object} options - Speech options
   * @returns {Promise<void>}
   */
  const speak = useCallback(async (text, options = {}) => {
    if (!isAudioReady || !text) {
      console.warn('Audio not ready or no text provided');
      return;
    }

    try {
      setIsSpeaking(true);
      setError(null);
      
      // Ensure audio context is running
      if (audioContext && audioContext.state === 'suspended') {
        await audioContext.resume();
      }
      
      // Speak with selected voice
      await speakUtil(text, {
        ...options,
        voice: selectedVoice || undefined
      });
      
    } catch (err) {
      console.error('❌ Speak error:', err);
      setError({
        message: 'Failed to speak text',
        details: err.message
      });
      throw err;
    } finally {
      if (isAudioReady) {
        setIsSpeaking(false);
      }
    }
  }, [isAudioReady, audioContext, selectedVoice]);

  /**
   * Stops any ongoing speech
   */
  const stopSpeaking = useCallback(() => {
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  }, []);

  return {
    isAudioReady,
    isSpeaking,
    error,
    audioContext,
    selectedVoice,
    availableVoices,
    speak,
    stopSpeaking,
    setSelectedVoice
  };
};

export default useAudio;
