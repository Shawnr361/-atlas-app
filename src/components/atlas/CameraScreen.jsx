import React, { useRef, useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { X, Loader2, Zap, AlertCircle, Camera, GripVertical } from 'lucide-react';
import { base44 } from '@/api/base44Client';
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

  const { size, startResize, pinchHandlers } = useResizablePanel(
    'atlas_panel_camera',
    { w: 448, h: 420 },
    { minW: 280, minH: 300 }
  );

  const { pos, dragHandlers, isDragging } = useSmoothDrag({ initialX: Math.max(0, (window.innerWidth - 448) / 2), initialY: 64 });

  useEffect(() => {
    cancelledRef.current = false;
    let mounted = true;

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
        if (!mounted || cancelledRef.current) {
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
        if (mounted) {
          setError(e.message || 'Camera access denied. Please allow camera permissions in your browser settings.');
        }
      }
    };

    startCamera();

    return () => {
      mounted = false;
      cancelledRef.current = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, []);

  const captureAndAnalyze = useCallback(async () => {
    if (!streaming || analyzing) return;
    setAnalyzing(true);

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
      const llmRes = await base44.integrations.Core.InvokeLLM({
        prompt:
          'You are ATLAS, an AI assistant with a camera. Analyze this image and: ' +
          '1) Identify ALL significant objects visible. ' +
          '2) For each object, provide a brief but informative research insight — something educational, interesting, or useful. ' +
          'Respond naturally and conversationally, as if speaking directly to the user. ' +
          'Start with what you see overall, then go through each key object with its research insight. ' +
          'Be concise but informative.',
        file_urls: [fileUrl],
        add_context_from_internet: true,
        model: 'gemini_3_flash',
      });
      if (cancelledRef.current) return;

      const analysis =
        typeof llmRes === 'string'
          ? llmRes
          : llmRes?.response || llmRes?.text || llmRes?.output || JSON.stringify(llmRes);

      setThinkingSteps(['Analysis complete.']);
      onResult(analysis);
    } catch (e) {
      if (!cancelledRef.current) {
        setError(e.message || 'Failed to analyze image. Please try again.');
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
              {error ? 'Error' : streaming ? 'Camera Live' : analyzing ? 'Analyzing' : 'Starting'}
            </span>
          </div>
          <button
            onClick={onClose}
            disabled={analyzing}
            className="text-slate-500 hover:text-slate-300 transition-colors disabled:opacity-30"
            aria-label="Close camera"
          >
            <X className="w-3.5 h-3.5" />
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
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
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
              ) : (
                <>
                  <button
                    onClick={captureAndAnalyze}
                    disabled={!streaming}
                    className="w-12 h-12 rounded-full border-4 border-white/30 bg-cyan-500/20 backdrop-blur-md flex items-center justify-center hover:bg-cyan-500/40 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                    aria-label="Capture and analyze"
                  >
                    <Zap className="w-5 h-5 text-white" />
                  </button>
                  <span className="text-[9px] font-mono text-white/50 tracking-[0.3em] uppercase">
                    Tap to capture & identify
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