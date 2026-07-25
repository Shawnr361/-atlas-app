import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Mic, MicOff, Send, Volume2, Square, X } from 'lucide-react';
import { useCreatorMode } from '@/lib/CreatorModeContext';
import { detectCreatorAccess } from '@/lib/creatorAccess';
import { ATLAS_SOUL } from '@/lib/atlasSoul';
import { useVoiceRecognition } from '@/hooks/useVoiceRecognition';
import ReactMarkdown from 'react-markdown';
import { think } from '@/lib/atlasBrain';

export default function VoiceChat() {
  const [messages, setMessages] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [continuous, setContinuous] = useState(false);
  const continuousRef = useRef(false);
  const handleInputRef = useRef(() => {});
  const startListeningRef = useRef(() => {});
  const scrollRef = useRef(null);
  const navigate = useNavigate();
  const { activate } = useCreatorMode();

  const speak = useCallback((text) => {
    if (!('speechSynthesis' in window)) {
      if (continuousRef.current) setTimeout(() => startListeningRef.current(), 500);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = text.replace(/[*_#`]/g, '');
    const utterance = new SpeechSynthesisUtterance(plain);
    utterance.rate = 0.95;
    utterance.pitch = 0.85;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      setIsSpeaking(false);
      if (continuousRef.current) setTimeout(() => startListeningRef.current(), 400);
    };
    window.speechSynthesis.speak(utterance);
  }, []);

  const handleUserInput = useCallback(async (text) => {
    if (!text.trim()) return;

    if (detectCreatorAccess(text)) {
      setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: Date.now() }]);
      continuousRef.current = false;
      setContinuous(false);
      activate();
      setTimeout(() => navigate('/goals', { state: { openForm: true, priority: 'Critical' } }), 1600);
      return;
    }

    setMessages((prev) => [...prev, { role: 'user', content: text, timestamp: Date.now() }]);
    setIsProcessing(true);

    try {
      const history = messages.slice(-6).map((m) => ({
        role: m.role === 'user' ? 'user' : 'assistant',
        content: m.content
      }));

      // IMPORTANT: Replace 'YOUR_OPENROUTER_KEY_HERE' with your actual OpenRouter key, 
      // or ensure it is saved in localStorage under 'atlas_openrouter_key'
      const myKey = localStorage.getItem('atlas_openrouter_key') || 'YOUR_OPENROUTER_KEY_HERE';

      const result = await think({
        userMessage: text,
        history: history,
        settings: {
          chain: [{ provider: 'openrouter', key: myKey, model: 'meta-llama/llama-3-8b-instruct:free' }],
          maxTokens: 256,
          temperature: 0.7
        }
      });

      const response = result.reply;

      setMessages((prev) => [...prev, { role: 'atlas', content: response, timestamp: Date.now() }]);
      speak(response);
    } catch (e) {
      setMessages((prev) => [
        ...prev,
        { role: 'atlas', content: 'Signal disruption detected. Retry ready.', timestamp: Date.now() },
      ]);
    }
    setIsProcessing(false);
  }, [messages, navigate, activate, speak]);
  
  handleInputRef.current = handleUserInput;

  const { startListening, interimText, status, supported } = useVoiceRecognition(handleUserInput);
  startListeningRef.current = startListening;
  const isListening = status === 'listening';

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, interimText, isProcessing]);

  const toggleVoice = () => {
    if (isListening || isSpeaking || continuous) {
      continuousRef.current = false;
      setContinuous(false);
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      continuousRef.current = true;
      setContinuous(true);
      startListening();
    }
  };

  const sendText = () => {
    if (!textInput.trim() || isProcessing) return;
    const text = textInput;
    setTextInput('');
    handleUserInput(text);
  };

  const statusLabel = isListening ? 'LISTENING' : isProcessing ? 'PROCESSING' : isSpeaking ? 'SPEAKING' : 'READY';

  return (
    <div className="min-h-screen lg:pl-20 pt-16 lg:pt-0 flex flex-col">
      <div className="glass-card border-b border-cyan-500/10 px-6 py-4 flex items-center gap-3">
        <motion.div
          className="w-3 h-3 rounded-full bg-cyan-400"
          animate={{ opacity: [1, 0.3, 1] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
        <h1 className="text-lg font-bold text-cyan-50 tracking-wider">ATLAS Voice Interface</h1>
        <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest ml-auto">
          {statusLabel}
        </span>
        <button
          onClick={() => navigate('/')}
          className="flex items-center justify-center w-8 h-8 rounded-full glass-card border border-cyan-500/20 text-slate-400 hover:text-cyan-400 hover:border-cyan-500/40 transition-colors shrink-0"
          aria-label="Exit to home"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto scrollbar-thin p-4 sm:p-6 space-y-4">
        {messages.length === 0 && (
          <div className="flex items-center justify-center h-full min-h-[300px]">
            <div className="text-center">
              <motion.div
                className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-cyan-500/20 to-purple-500/20 border border-cyan-500/20 flex items-center justify-center mb-4"
                animate={{ scale: [1, 1.05, 1] }}
                transition={{ duration: 3, repeat: Infinity }}
              >
                <Volume2 className="w-8 h-8 text-cyan-400/60" />
              </motion.div>
              <p className="text-slate-500 font-mono text-sm">Tap the microphone to speak with ATLAS</p>
              <p className="text-slate-600 font-mono text-xs mt-1">continuous conversation · listen → speak → listen</p>
              {!supported && (
                <p className="text-amber-500/70 font-mono text-xs mt-3">Voice input unsupported in this browser — use text below</p>
              )}
            </div>
          </div>
        )}

        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[80%] sm:max-w-[60%] rounded-2xl px-4 py-3 ${
                  msg.role === 'user'
                    ? 'bg-cyan-600/20 border border-cyan-500/20 text-cyan-50'
                    : 'glass-card text-slate-300'
                }`}
              >
                {msg.role === 'atlas' ? (
                  <ReactMarkdown className="text-sm prose prose-sm prose-invert max-w-none">
                    {msg.content}
                  </ReactMarkdown>
                ) : (
                  <p className="text-sm">{msg.content}</p>
                )}
                <p className="text-[9px] font-mono text-slate-600 mt-2">
                  {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {isListening && interimText && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-end">
            <div className="max-w-[80%] rounded-2xl px-4 py-3 bg-cyan-600/10 border border-cyan-500/10 text-cyan-200/50 italic text-sm">
              {interimText}...
            </div>
          </motion.div>
        )}

        {isProcessing && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
            <div className="glass-card rounded-2xl px-4 py-3 flex items-center gap-2">
              <div className="flex gap-1">
                {[0, 1, 2].map((j) => (
                  <motion.div
                    key={j}
                    className="w-1.5 h-1.5 rounded-full bg-cyan-400"
                    animate={{ opacity: [0.3, 1, 0.3] }}
                    transition={{ duration: 1, repeat: Infinity, delay: j * 0.2 }}
                  />
                ))}
              </div>
              <span className="text-[10px] font-mono text-slate-500">ATLAS</span>
            </div>
          </motion.div>
        )}
      </div>

      <AnimatePresence>
        {(isListening || isSpeaking) && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 64, opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="flex items-end justify-center gap-0.5 px-6 overflow-hidden"
          >
            {Array.from({ length: 28 }).map((_, i) => (
              <motion.div
                key={i}
                className={`w-1 rounded-full ${isSpeaking ? 'bg-purple-400/60' : 'bg-cyan-400/60'}`}
                animate={{ height: [8, 16 + Math.random() * 28, 8] }}
                transition={{
                  duration: 0.5 + Math.random() * 0.5,
                  repeat: Infinity,
                  ease: 'easeInOut',
                  delay: i * 0.03,
                }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="glass-card border-t border-cyan-500/10 p-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <button
            onClick={toggleVoice}
            disabled={!supported}
            className={`p-4 rounded-full transition-all flex-shrink-0 ${
              isListening || isSpeaking || continuous
                ? 'bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse'
                : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 hover:bg-cyan-500/20'
            } disabled:opacity-40`}
            title={continuous ? 'Tap to stop' : 'Tap for continuous voice mode'}
          >
            {isListening || isSpeaking || continuous ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          <input
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && sendText()}
            placeholder={isListening ? 'Listening...' : 'Type a message...'}
            disabled={isProcessing}
            className="flex-1 bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 focus:border-cyan-500/50 focus:outline-none font-mono"
          />

          <button
            onClick={sendText}
            disabled={isProcessing || !textInput.trim()}
            className="p-3 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 hover:bg-cyan-500/20 transition-all disabled:opacity-40 flex-shrink-0"
          >
            {isProcessing ? (
              <div className="w-5 h-5 border-2 border-cyan-400/30 border-t-cyan-400 rounded-full animate-spin" />
            ) : (
              <Send className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
