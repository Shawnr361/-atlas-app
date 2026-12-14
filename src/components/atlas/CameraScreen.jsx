import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { X, Loader2, Zap, AlertCircle, Camera, GripVertical, ScanEye, RotateCcw } from 'lucide-react';
import { loadDetector, detectFrame, describeObjects, detectorError } from '@/lib/liveDetector';
import { logError, plainError } from '@/lib/errorLog';
import { base44 } from '@/api/base44Client';
import { askPermission } from '@/lib/attention';
import { useResizablePanel } from '@/hooks/useResizablePanel';
import { useSmoothDrag } from '@/hooks/useSmoothDrag';

export default function CameraScreen({ onResult, onClose, setThinkingSteps }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cancelledRef = useRef(false);
  const [streaming, setStreaming] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [capturedImage, setCapturedImage] = useState(null);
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
    'atlas_panel_camera',
    { w: 448, h: 420 },
    { minW: 280, minH: 300 }
  );

  const { pos, dragHandlers, isDragging } = useSmoothDrag({ initialX: Math.max(0, (window.innerWidth - 448) / 2), initialY: 64 });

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
    if (!streaming || !liveOn || capturedImage) {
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
        const objects = await detectFrame(model, videoRef.current, 0.5);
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
  }, [streaming, liveOn, capturedImage, detectorTry]);

  const retake = useCallback(() => {
    setCapturedImage(null);
    setResult(null);
    setError('');
    setAnalyzing(false);
    setStreaming(false);
    startCameraRef.current?.();
  }, []);

  const captureAndAnalyze = useCallback(async () => {
    if (!streaming || analyzing) return;
    setAnalyzing(true);
    setResult(null);

    try {
      const video = videoRef.current;
      const maxDim = 1280;
      let w = video.videoWidth || 720;
      let h = video.videoHeight || 960;
      if (w > maxDim || h > maxDim) {
        const scale = maxDim / Math.max(w, h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, w, h);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setCapturedImage(dataUrl);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
      const file = new File([blob], 'atlas_camera_capture.jpg', { type: 'image/jpeg' });

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }

      if (cancelledRef.current) return;

      setThinkingSteps(['Uploading image...']);
      const uploadRes = await base44.integrations.Core.UploadFile({ file });
      if (cancelledRef.current) return;
      const fileUrl = uploadRes.file_url;

      setThinkingSteps(['Identifying objects and researching...']);
      const seen = describeObjects(liveObjectsRef.current || []);
      const ask = base44.integrations.Core.InvokeLLM({
        prompt:
          (seen ? `ATLAS's live detector on the phone currently sees: ${seen}. ` : '') +
          'You are ATLAS, an AI assistant with a camera. Analyze this image and: ' +
          '1) Identify ALL significant objects visible. ' +
          '2) For each object, provide a brief but informative research insight — something educational, interesting, or useful. ' +
          'Respond naturally and conversationally, as if speaking directly to the user. ' +
          'Start with what you see overall, then go through each key object with its research insight. ' +
          'Be concise but informative.',
        file_urls: [fileUrl],
        add_context_from_internet: true,
      });
      // Never wait forever: after 75 seconds, say so instead of spinning.
      const llmRes = await Promise.race([
        ask,
        new Promise((_, reject) => setTimeout(() => reject(new Error('timeout: no answer about the picture after 75 seconds')), 75000)),
      ]);
      if (cancelledRef.current) return;

      const analysis =
        typeof llmRes === 'string'
          ? llmRes
          : llmRes?.response || llmRes?.text || llmRes?.output || JSON.stringify(llmRes);

      if (!analysis || String(analysis).startsWith('⚠️')) throw new Error(String(analysis || 'empty answer'));
      setThinkingSteps(['Analysis complete.']);
      setResult({ text: analysis });
      onResult(analysis);
    } catch (e) {
      if (!cancelledRef.current) {
        const raw = String(e?.message || e || 'unknown error');
        const short = /timeout/i.test(raw)
          ? "I couldn't get an answer about the picture in time. Tap Retake to try again."
          : plainError(raw.startsWith('⚠️') ? raw : `⚠️ ${raw}`).replace(/^⚠️\s*/, '');
        logError(`Camera analysis failed: ${raw}`);
        setResult({ error: short });
        setThinkingSteps([]);
      }
    } finally {
      if (!cancelledRef.current) setAnalyzing(false);
    }
  }, [streaming, analyzing, onResult, setThinkingSteps]);

  return (
    <motion.div
      initial={{ opacity: 0, y: -24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -24 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="fixed pointer-events-auto cursor-grab active:cursor-grabbing"
      style={{
        touchAction: 'none',
        width: size.w,
        maxHeight: size.h,
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        zIndex: isDragging ? 60 : 55,
        willChange: 'transform',
      }}
      {...dragHandlers}
      {...pinchHandlers}
    >
      <div className="flex justify-center py-1">
        <GripVertical className="w-3.5 h-3.5 text-cyan-400/30" />
      </div>
      <div className="ghost-panel rounded-2xl overflow-hidden border border-cyan-500/20 flex flex-col" style={{ height: size.h - 12 }}>
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-cyan-500/10 shrink-0">
          <div className="flex items-center gap-2">
            <Camera className="w-3.5 h-3.5 text-cyan-400" />
            <div className={`w-2 h-2 rounded-full ${streaming ? 'bg-cyan-400 animate-pulse' : 'bg-amber-400'}`} />
            <span className="text-[9px] font-mono text-cyan-400/70 tracking-[0.25em] uppercase">
              {error ? 'Error' : analyzing ? 'Analyzing' : capturedImage ? 'Captured' : streaming ? 'Camera Live' : 'Starting'}
            </span>
          </div>
          <button
            onClick={() => { cancelledRef.current = true; onClose(); }}
            onPointerDown={(e) => e.stopPropagation()}
            className="w-7 h-7 -mr-1 rounded-full flex items-center justify-center text-slate-300 hover:text-white bg-slate-800/70 border border-slate-600/50 transition-colors"
            aria-label="Close camera"
          >
            <X className="w-4 h-4" />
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
            {/* Live feed or captured image */}
            <div className="flex-1 flex items-center justify-center overflow-hidden bg-black min-h-0">
              {capturedImage ? (
                <img src={capturedImage} alt="Captured frame" className="max-w-full max-h-full object-contain" />
              ) : (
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

            {/* Capture button or analyzing state */}
            <div className="py-3 flex flex-col items-center gap-2 shrink-0">
              {analyzing ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="w-6 h-6 text-cyan-400 animate-spin" />
                  <span className="text-[9px] font-mono text-cyan-400/70 tracking-[0.3em] uppercase">
                    Identifying & researching...
                  </span>
                </div>
              ) : capturedImage ? (
                <div className="w-full px-4 flex flex-col items-center gap-2">
                  {result?.error && <p className="text-[11px] text-amber-200/90 text-center">{result.error}</p>}
                  {result?.text && <p className="text-[11px] text-cyan-100/90 text-center line-clamp-3">{result.text}</p>}
                  <button
                    onClick={retake}
                    onPointerDown={(e) => e.stopPropagation()}
                    className="px-4 py-1.5 rounded-full bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono tracking-wider uppercase flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3 h-3" /> Retake
                  </button>
                </div>
              ) : (
                <>
                  <button
                    onClick={captureAndAnalyze}
                    onPointerDown={(e) => e.stopPropagation()}
                    disabled={!streaming}
                    className="w-12 h-12 rounded-full border-4 border-white/30 bg-cyan-500/20 backdrop-blur-md flex items-center justify-center hover:bg-cyan-500/40 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Capture and analyze"
                  >
                    <Zap className="w-5 h-5 text-white" />
                  </button>
                  <span className="text-[10px] text-cyan-100/90 text-center px-4 min-h-[14px]">
                    {liveOn && liveObjects.length ? `I can see ${describeObjects(liveObjects)}` : ''}
                  </span>
                  <span className="text-[9px] font-mono text-white/50 tracking-[0.3em] uppercase">
                    Tap for a deeper look
                  </span>
                </>
              )}
            </div>
          </>
        )}
      </div>

      {/* Resize handle — bottom-right corner */}
      <div
        onMouseDown={(e) => startResize(e, 'se')}
        onTouchStart={(e) => startResize(e, 'se')}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize pointer-events-auto touch-none"
        style={{
          background: 'linear-gradient(135deg, transparent 50%, rgba(6,182,212,0.4) 50%)',
        }}
      />
    </motion.div>
  );
}