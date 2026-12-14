import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { X, Loader2, Zap, AlertCircle, Camera, GripVertical, ScanEye } from 'lucide-react';
import { loadDetector, detectFrame, describeObjects, detectorError } from '@/lib/liveDetector';
import { logError, plainError } from '@/lib/errorLog';
import { registerCamera, frameFrom, rememberImage, noteAnswer, askAboutImage } from '@/lib/cameraContext';
import { askPermission } from '@/lib/attention';
import { useResizablePanel } from '@/hooks/useResizablePanel';
import { useSmoothDrag } from '@/hooks/useSmoothDrag';

export default function CameraScreen({ onResult, onClose, setThinkingSteps }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cancelledRef = useRef(false);
  const [streaming, setStreaming] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState('');
  // Live object detection (in the browser, nothing uploaded)
  const overlayRef = useRef(null);
  const liveObjectsRef = useRef([]);
  const [liveOn, setLiveOn] = useState(true);
  const [detectorState, setDetectorState] = useState('idle'); // idle | loading | ready | failed
  const [liveObjects, setLiveObjects] = useState([]);
  const [detectorTry, setDetectorTry] = useState(0);
  // After a capture: the photo stays here, with what ATLAS found or why it couldn't,
  // until you tap Retake or close this screen yourself.
  const [result, setResult] = useState(null); // { text } | { error }

  const { size, startResize, pinchHandlers } = useResizablePanel(
    'atlas_panel_camera_v3',
    { w: Math.min(520, window.innerWidth - 16), h: Math.max(340, Math.min(520, Math.round(window.innerHeight * 0.55))) },
    { minW: 260, minH: 260 }
  );

  const { pos, dragHandlers, isDragging } = useSmoothDrag({ storageKey: 'atlas_pos_camera',  initialX: Math.max(8, (window.innerWidth - Math.min(520, window.innerWidth - 16)) / 2), initialY: 8 });

  const mountedRef = useRef(true);
  const startCameraRef = useRef(null);

  useEffect(() => {
    cancelledRef.current = false;
    mountedRef.current = true;
    const startCamera = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera not supported on this device.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (!mountedRef.current || cancelledRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStreaming(true);
      } catch (e) {
        if (mountedRef.current) {
          setError(e.message || 'Camera access denied. Please allow camera permissions in your browser settings.');
          if (e?.name === 'NotAllowedError' || e?.name === 'SecurityError') {
            askPermission({
              title: 'Let ATLAS use your camera',
              body: "Your browser blocked the camera for ATLAS. Tap the lock or settings icon beside the address, set Camera to Allow, then tap Try again.",
              allowLabel: 'Try again',
              run: () => { setError(null); return startCamera(); },
            });
          }
        }
      }
    };

    startCameraRef.current = startCamera;
    startCamera();

    return () => {
      mountedRef.current = false;
      cancelledRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!streaming || !liveOn) {
      const c = overlayRef.current;
      if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
      return;
    }
    let stop = false;
    let timer = null;
    let model = null;
    setDetectorState((s) => (s === 'ready' ? s : 'loading'));

    const draw = (objects) => {
      const video = videoRef.current;
      const canvas = overlayRef.current;
      if (!video || !canvas) return;
      const cw = video.clientWidth, ch = video.clientHeight;
      const vw = video.videoWidth || 1, vh = video.videoHeight || 1;
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, cw, ch);
      // the video fills the box (object-cover), so map from video pixels
      const scale = Math.max(cw / vw, ch / vh);
      const ox = (cw - vw * scale) / 2, oy = (ch - vh * scale) / 2;
      ctx.lineWidth = 2;
      ctx.font = '600 11px ui-monospace, monospace';
      objects.forEach((o) => {
        const [x, y, w, h] = o.box;
        const rx = ox + x * scale, ry = oy + y * scale, rw = w * scale, rh = h * scale;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.95)';
        ctx.shadowColor = 'rgba(34, 211, 238, 0.8)';
        ctx.shadowBlur = 8;
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.shadowBlur = 0;
        const tag = `${o.label} ${Math.round(o.score * 100)}%`;
        const tw = ctx.measureText(tag).width + 8;
        ctx.fillStyle = 'rgba(8, 47, 73, 0.85)';
        ctx.fillRect(rx, Math.max(0, ry - 16), tw, 16);
        ctx.fillStyle = '#a5f3fc';
        ctx.fillText(tag, rx + 4, Math.max(11, ry - 4));
      });
    };

    const loop = async () => {
      if (stop) return;
      try {
        const objects = await detectFrame(model, videoRef.current, 0.4);
        if (stop) return;
        liveObjectsRef.current = objects;
        setLiveObjects(objects);
        draw(objects);
      } catch {}
      // about 4 checks a second keeps phones cool
      timer = setTimeout(loop, 250);
    };

    loadDetector()
      .then((m) => {
        if (stop) return;
        model = m;
        setDetectorState('ready');
        loop();
      })
      .catch((e) => {
        if (stop) return;
        setDetectorState('failed');
        logError(`Live detection could not load: ${detectorError || e?.message || e}`);
      });

    return () => { stop = true; if (timer) clearTimeout(timer); };
  }, [streaming, liveOn, detectorTry]);

  // Let the rest of ATLAS see through this camera while it is open: any question Tee
  // asks (voice or text) goes to a picture-capable model with the current frame.
  useEffect(() => registerCamera({
    grab: () => (videoRef.current && streamRef.current ? frameFrom(videoRef.current) : null),
    objects: () => liveObjectsRef.current || [],
    show: (text) => { if (mountedRef.current) setResult({ text }); },
  }), []);

  const clearResult = useCallback(() => setResult(null), []);

  // "What's this?": looks at the live frame without freezing the camera.
  const lookNow = useCallback(async () => {
    if (!streaming || analyzing || !videoRef.current) return;
    const frame = frameFrom(videoRef.current);
    if (!frame) return;
    setAnalyzing(true);
    setResult(null);
    rememberImage(frame);
    try {
      setThinkingSteps(['Looking through the camera...']);
      const seen = describeObjects(liveObjectsRef.current || []);
      const answer = await askAboutImage('What am I pointing the camera at? Name the main things you can see.', frame, { seen, research: true });
      if (cancelledRef.current) return;
      if (!answer || String(answer).startsWith('⚠️')) throw new Error(String(answer || 'empty answer'));
      noteAnswer(answer);
      setThinkingSteps([]);
      setResult({ text: answer });
      onResult(answer);
    } catch (e) {
      if (!cancelledRef.current) {
        const raw = String(e?.message || e || 'unknown error').replace(/^⚠️\s*/, '');
        const short = /timeout/i.test(raw)
          ? "I couldn't get an answer about the picture in time. Tap the button to try again."
          : plainError(`⚠️ ${raw}`).replace(/^⚠️\s*/, '');
        logError(`Camera look failed: ${raw}`);
        setResult({ error: short });
        setThinkingSteps([]);
      }
    } finally {
      if (!cancelledRef.current) setAnalyzing(false);
    }
  }, [streaming, analyzing, onResult, setThinkingSteps]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="fixed pointer-events-auto cursor-grab active:cursor-grabbing"
      style={{
        touchAction: 'none',
        width: size.w,
        maxHeight: size.h,
        left: 0, top: 0, x: pos.x, y: pos.y,
        zIndex: isDragging ? 60 : 55,
        willChange: 'transform',
      }}
      {...dragHandlers}
      {...pinchHandlers}
    >
      <div className="flex justify-center py-1">
        <GripVertical className="w-3.5 h-3.5 text-cyan-400/30" />
      </div>
      <div className="ghost-panel rounded-2xl overflow-hidden border-2 border-cyan-400/50 flex flex-col" style={{ height: size.h - 12, boxShadow: '0 0 24px rgba(34,211,238,0.25)', background: 'rgba(2,6,23,0.55)' }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-cyan-500/10 shrink-0">
          <div className="flex items-center gap-2">
            <Camera className="w-3.5 h-3.5 text-cyan-400" />
            <div className={`w-2 h-2 rounded-full ${streaming ? 'bg-cyan-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="text-[11px] font-mono text-cyan-200 tracking-[0.25em] uppercase">
              {error ? 'Error' : analyzing ? 'Analysing image' : streaming ? 'Camera Live' : 'Starting'}
            </span>
          </div>
          <button
            onClick={() => { cancelledRef.current = true; onClose(); }}
            onPointerDown={(e) => e.stopPropagation()}
            className="h-8 px-3 -mr-1 rounded-full flex items-center gap-1 text-white bg-red-500/80 hover:bg-red-500 border border-red-300/60 text-[10px] font-mono tracking-wider uppercase transition-colors"
            aria-label="Close camera"
          >
            <X className="w-4 h-4" /> Close
          </button>
        </div>

        {error ? (
          <div className="flex flex-col items-center justify-center px-8 py-10 text-center">
            <AlertCircle className="w-8 h-8 text-red-400 mb-3" />
            <p className="text-xs text-white/80 mb-4">{error}</p>
            <button
              onClick={onClose}
              className="px-5 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono tracking-wider uppercase hover:bg-cyan-500/30 transition-colors"
            >
              Close
            </button>
          </div>
        ) : (
          <>
            {/* Live feed */}
            <div className="flex-1 flex items-center justify-center overflow-hidden bg-black min-h-0">
              {(
                <div className="relative w-full h-full">
                  <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  <canvas ref={overlayRef} className="absolute inset-0 w-full h-full pointer-events-none" />
                  <div className="absolute top-2 left-2 right-2 flex flex-wrap gap-1 pointer-events-none">
                    {liveOn && detectorState === 'loading' && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-900/80 text-[9px] font-mono text-cyan-300 tracking-wider">Loading object detector...</span>
                    )}
                    {liveOn && detectorState === 'failed' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setDetectorState('loading'); setDetectorTry((n) => n + 1); }}
                        onPointerDown={(e) => e.stopPropagation()}
                        className="pointer-events-auto px-2 py-0.5 rounded-full bg-slate-900/80 text-[9px] font-mono text-amber-300 tracking-wider"
                      >Live detection could not load · tap to retry</button>
                    )}
                    {liveOn && detectorState === 'ready' && liveObjects.length === 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-slate-900/80 text-[9px] font-mono text-cyan-300/70 tracking-wider">Scanning...</span>
                    )}
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setLiveOn((v) => !v); }}
                    onPointerDown={(e) => e.stopPropagation()}
                    className={`absolute bottom-2 right-2 px-2 py-1 rounded-full text-[9px] font-mono tracking-wider uppercase flex items-center gap-1 border ${liveOn ? 'bg-cyan-500/30 border-cyan-400/50 text-cyan-100' : 'bg-slate-900/80 border-slate-500/40 text-slate-300'}`}
                    aria-label={liveOn ? 'Turn live detection off' : 'Turn live detection on'}
                  >
                    <ScanEye className="w-3 h-3" /> {liveOn ? 'Live on' : 'Live off'}
                  </button>
                </div>
              )}
            </div>

            {/* What ATLAS sees: stays until you clear it or close the camera */}
            {result && (
              <div className="relative mx-3 mt-2 px-3 py-2 rounded-xl bg-slate-900/80 border border-cyan-500/20 max-h-28 overflow-y-auto shrink-0" onPointerDown={(e) => e.stopPropagation()}>
                <button
                  onClick={clearResult}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center text-slate-300 bg-slate-800/80"
                  aria-label="Clear answer"
                >
                  <X className="w-3 h-3" />
                </button>
                <p className={`text-[13px] leading-snug pr-5 ${result.error ? 'text-amber-200' : 'text-cyan-50'}`}>{result.error || result.text}</p>
              </div>
            )}

            <div className="py-3 flex flex-col items-center gap-1.5 shrink-0">
              <span className="text-xs text-cyan-50 text-center px-4 min-h-[14px]">
                {liveOn && liveObjects.length ? `I can see ${describeObjects(liveObjects)}` : ''}
              </span>
              <button
                onClick={lookNow}
                onPointerDown={(e) => e.stopPropagation()}
                disabled={!streaming || analyzing}
                className="w-12 h-12 rounded-full border-4 border-white/30 bg-cyan-500/20 backdrop-blur-md flex items-center justify-center hover:bg-cyan-500/40 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                aria-label="Tell me what you see"
              >
                {analyzing ? <Loader2 className="w-5 h-5 text-cyan-300 animate-spin" /> : <Zap className="w-5 h-5 text-white" />}
              </button>
              <span className="text-[9px] font-mono text-white/50 tracking-[0.25em] uppercase text-center px-3">
                {analyzing ? 'Analysing image...' : 'Tap to describe, or ask in the box below'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* Resize handle — bottom-right corner */}
      <div
        onMouseDown={(e) => startResize(e, 'se')}
        onTouchStart={(e) => startResize(e, 'se')}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-0 right-0 w-9 h-9 z-20 cursor-nwse-resize pointer-events-auto touch-none"
        style={{
          background: 'linear-gradient(135deg, transparent 50%, rgba(6,182,212,0.4) 50%)',
        }}
      />
    </motion.div>
  );
}