import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ArrowLeft, ArrowRight, RotateCw, Lock, Search, GripVertical, Globe, ExternalLink } from 'lucide-react';
import { useResizablePanel } from '@/hooks/useResizablePanel';
import { useSmoothDrag } from '@/hooks/useSmoothDrag';
import { askToSignIn } from '@/lib/attention';

export default function BrowserScreen({ url, label, onClose }) {
  const [currentUrl, setCurrentUrl] = useState(url);
  const [inputUrl, setInputUrl] = useState(url || '');
  const [history, setHistory] = useState(url ? [url] : []);
  const [historyIndex, setHistoryIndex] = useState(url ? 0 : -1);
  const [loading, setLoading] = useState(true);
  const [iframeError, setIframeError] = useState(false);
  const iframeRef = useRef(null);
  const navigateRef = useRef(() => {});
  const [proxyHtml, setProxyHtml] = useState(null);
  const [proxyFailed, setProxyFailed] = useState(false);

  const { size, startResize, pinchHandlers } = useResizablePanel(
    'atlas_panel_browser',
    { w: 420, h: 500 },
    { minW: 280, minH: 200 }
  );

  const { pos, dragHandlers, isDragging } = useSmoothDrag({ storageKey: 'atlas_pos_browser',  initialX: window.innerWidth - 440, initialY: 64 });

  // === Listen for link clicks from the iframe (postMessage) ===
  useEffect(() => {
    const handleMessage = (e) => {
      if (e.data && e.data.type === 'atlas_navigate' && e.data.url) {
        navigateRef.current(e.data.url);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    if (url) {
      navigateTo(url);
    } else {
      setCurrentUrl(null);
      setProxyHtml(null);
      setProxyFailed(false);
      setIframeError(false);
      setLoading(false);
    }
  }, [url]);

  const loadThroughProxy = async (targetUrl) => {
    setLoading(true);
    setIframeError(false);
    setProxyHtml(null);
    setProxyFailed(false);
    try {
      const res = await fetch('/api/integrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'proxy',
          url: targetUrl,
        }),
      });
      const data = await res.json();
      if (data?.sign_in) askToSignIn(data.url || targetUrl, 'This page needs you signed in.');
      if (data?.success && data?.html) {
        setProxyHtml(data.html);
        setLoading(false);
      } else if (data?.redirect) {
        setProxyFailed(true);
        setLoading(false);
      } else {
        setProxyFailed(true);
        setLoading(false);
        setTimeout(() => setIframeError(true), 4000);
      }
    } catch (err) {
      setProxyFailed(true);
      setLoading(false);
      setTimeout(() => setIframeError(true), 4000);
    }
  };

  const navigateTo = (targetUrl) => {
    let cleanUrl = (targetUrl || '').trim();
    if (!cleanUrl) return;
    if (!/^https?:\/\//.test(cleanUrl)) {
      if (/^[a-z0-9-]+\.[a-z]{2,}/.test(cleanUrl)) {
        cleanUrl = `https://${cleanUrl}`;
      } else {
        cleanUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(cleanUrl)}`;
      }
    }
    setCurrentUrl(cleanUrl);
    setInputUrl(cleanUrl);
    setHistory((prev) => [...prev.slice(0, historyIndex + 1), cleanUrl]);
    setHistoryIndex((prev) => prev + 1);
    loadThroughProxy(cleanUrl);
  };
  navigateRef.current = navigateTo;

  const goBack = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setCurrentUrl(history[newIndex]);
      setInputUrl(history[newIndex]);
      loadThroughProxy(history[newIndex]);
    }
  };

  const goForward = () => {
    if (historyIndex < history.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setCurrentUrl(history[newIndex]);
      setInputUrl(history[newIndex]);
      loadThroughProxy(history[newIndex]);
    }
  };

  const refresh = () => {
    if (currentUrl) {
      loadThroughProxy(currentUrl);
    }
  };

  const handleInputSubmit = (e) => {
    e.preventDefault();
    navigateTo(inputUrl);
  };

  const getDomain = (urlStr) => {
    try {
      return new URL(urlStr).hostname.replace(/^www\./, '');
    } catch {
      return urlStr;
    }
  };

  return (
    <AnimatePresence>
      {currentUrl && (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="fixed pointer-events-auto cursor-grab active:cursor-grabbing"
          style={{
            touchAction: 'none',
            width: size.w,
            height: size.h,
            left: 0, top: 0, x: pos.x, y: pos.y,
            zIndex: isDragging ? 60 : 30,
            willChange: 'transform',
          }}
          {...dragHandlers}
          {...pinchHandlers}
        >
          <div className="flex justify-center py-1">
            <GripVertical className="w-3.5 h-3.5 text-cyan-400/30" />
          </div>
          <div className="ghost-panel rounded-2xl overflow-hidden border border-cyan-500/20 flex flex-col h-full">
            {/* Header */}
            <div className="flex items-center gap-1 px-3 py-2 border-b border-cyan-500/10 shrink-0">
              <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="text-[9px] font-mono text-cyan-400/70 tracking-[0.2em] uppercase mr-1">
                ATLAS Browser
              </span>
              <button
                onClick={goBack}
                disabled={historyIndex <= 0}
                className="p-1 rounded text-cyan-400/60 hover:text-cyan-400 transition-colors disabled:opacity-20"
                aria-label="Back"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={goForward}
                disabled={historyIndex >= history.length - 1}
                className="p-1 rounded text-cyan-400/60 hover:text-cyan-400 transition-colors disabled:opacity-20"
                aria-label="Forward"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={refresh}
                className="p-1 rounded text-cyan-400/60 hover:text-cyan-400 transition-colors"
                aria-label="Refresh"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={onClose}
                onPointerDown={(e) => e.stopPropagation()}
                className="ml-auto p-1 rounded text-slate-500 hover:text-slate-300 transition-colors"
                aria-label="Close browser"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* URL bar */}
            <form onSubmit={handleInputSubmit} className="flex items-center gap-1.5 px-3 py-1.5 border-b border-cyan-500/10 shrink-0 bg-slate-950/40">
              <Lock className="w-3 h-3 text-emerald-400/50 shrink-0" />
              <input
                type="text"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder="Search or enter address..."
                className="flex-1 bg-transparent text-[11px] text-slate-300 placeholder-slate-600 outline-none font-mono min-w-0"
              />
              <button
                type="submit"
                className="p-0.5 rounded text-cyan-400/60 hover:text-cyan-400 transition-colors shrink-0"
                aria-label="Go"
              >
                <Search className="w-3 h-3" />
              </button>
            </form>

            {/* Iframe container */}
            <div className="relative bg-white flex-1 min-h-0">
              {loading && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/80 z-10">
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-6 h-6 border-2 border-cyan-500/30 border-t-cyan-400 rounded-full animate-spin" />
                    <span className="text-[9px] font-mono text-cyan-400/60 tracking-wider uppercase">Loading page...</span>
                  </div>
                </div>
              )}
              {iframeError ? (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-950/90 p-6">
                  <div className="text-center">
                    <Globe className="w-8 h-8 text-cyan-400/30 mx-auto mb-2" />
                    <p className="text-xs text-slate-400 font-light leading-relaxed">
                      This site couldn't be loaded in the embedded browser.
                    </p>
                    <a
                      href={currentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-1.5 text-[10px] font-mono text-cyan-400 hover:text-cyan-300 tracking-wider uppercase border border-cyan-500/30 rounded-full px-3 py-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      Open in new tab
                    </a>
                  </div>
                </div>
              ) : proxyHtml ? (
                <iframe
                  srcDoc={proxyHtml}
                  className="w-full h-full border-0"
                  title="ATLAS Browser"
                  sandbox="allow-scripts allow-forms allow-popups"
                  onLoad={() => setLoading(false)}
                />
              ) : proxyFailed ? (
                <iframe
                  ref={iframeRef}
                  src={currentUrl}
                  className="w-full h-full border-0"
                  title="ATLAS Browser"
                  sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                  onLoad={() => setLoading(false)}
                  onError={() => { setIframeError(true); setLoading(false); }}
                />
              ) : null}
            </div>

            {/* Footer — current domain */}
            <div className="flex items-center gap-2 px-3 py-1.5 border-t border-cyan-500/10 shrink-0">
              <span className="text-[8px] font-mono text-slate-500 truncate">
                {getDomain(currentUrl)}
              </span>
              {label && (
                <span className="text-[8px] font-mono text-cyan-400/40 ml-auto truncate">
                  {label}
                </span>
              )}
              <a
                href={currentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto p-0.5 text-cyan-400/40 hover:text-cyan-400 transition-colors shrink-0"
                aria-label="Open in new tab"
              >
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Resize handles */}
          <div
            onMouseDown={(e) => startResize(e, 'e')}
            onTouchStart={(e) => startResize(e, 'e')}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-0 right-0 w-3 h-full cursor-ew-resize hover:bg-cyan-400/30 transition-colors z-20 touch-none"
          />
          <div
            onMouseDown={(e) => startResize(e, 's')}
            onTouchStart={(e) => startResize(e, 's')}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-0 left-0 w-full h-3 cursor-ns-resize hover:bg-cyan-400/30 transition-colors z-20 touch-none"
          />
          <div
            onMouseDown={(e) => startResize(e, 'se')}
            onTouchStart={(e) => startResize(e, 'se')}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-0 right-0 w-9 h-9 z-20 cursor-nwse-resize hover:bg-cyan-400/40 transition-colors z-20 touch-none"
            style={{
              background: 'linear-gradient(135deg, transparent 50%, rgba(6,182,212,0.4) 50%)',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}