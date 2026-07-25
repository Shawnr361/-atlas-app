// ============================================================
// LAYER 2: PERCEPTION — ATLAS's Eyes and Ears
// ============================================================
// The AI understands the world around it (with permission).
// Inputs: camera, microphone, clipboard, screen capture, files,
// geolocation. Every perception input respects privacy first.
// ============================================================

export const PERCEPTION_INPUTS = [
  { id: 'camera',       name: 'Camera',         icon: 'Camera',   available: typeof navigator !== 'undefined' && !!navigator.mediaDevices },
  { id: 'microphone',   name: 'Microphone',     icon: 'Mic',      available: typeof navigator !== 'undefined' && !!navigator.mediaDevices },
  { id: 'clipboard',    name: 'Clipboard',      icon: 'Clipboard',available: typeof navigator !== 'undefined' && !!navigator.clipboard },
  { id: 'screencapture',name: 'Screen Capture', icon: 'Monitor',  available: typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia },
  { id: 'files',        name: 'File Upload',    icon: 'File',     available: true },
  { id: 'geolocation',  name: 'Geolocation',    icon: 'MapPin',   available: typeof navigator !== 'undefined' && !!navigator.geolocation },
];

let cameraStream = null;
let screenStream = null;

export async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera not available');
  cameraStream = await navigator.mediaDevices.getUserMedia({ video: true });
  return cameraStream;
}

export function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
}

export function getCameraStream() { return cameraStream; }

export async function capturePhoto() {
  if (!cameraStream) throw new Error('Camera not started');
  const track = cameraStream.getVideoTracks()[0];
  if (!track) throw new Error('No video track');
  const ImageCaptureClass = window.ImageCapture;
  if (ImageCaptureClass) {
    const capture = new ImageCaptureClass(track);
    return await capture.takePhoto();
  }
  // Fallback — use canvas
  const video = document.createElement('video');
  video.srcObject = cameraStream;
  await video.play();
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d').drawImage(video, 0, 0);
  return new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg'));
}

export async function readClipboard() {
  if (!navigator.clipboard?.readText) throw new Error('Clipboard not available');
  return await navigator.clipboard.readText();
}

export async function writeClipboard(text) {
  if (!navigator.clipboard?.writeText) throw new Error('Clipboard not available');
  await navigator.clipboard.writeText(text);
}

export async function startScreenCapture() {
  if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('Screen capture not available');
  screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
  return screenStream;
}

export function stopScreenCapture() {
  if (screenStream) {
    screenStream.getTracks().forEach(t => t.stop());
    screenStream = null;
  }
}

export async function getGeolocation() {
  if (!navigator.geolocation) throw new Error('Geolocation not available');
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      pos => resolve({
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      }),
      err => reject(err)
    );
  });
}

export function readFileAsText(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsText(file);
  });
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function getPerceptionState() {
  return {
    cameraActive: !!cameraStream,
    screenCaptureActive: !!screenStream,
    clipboardAvailable: !!navigator.clipboard,
    inputs: PERCEPTION_INPUTS.map(p => ({ ...p })),
  };
}