// Live object detection on the device camera — runs fully in the browser
// with TensorFlow.js and the COCO-SSD model (80 everyday objects: people,
// phones, cups, cars, dogs, laptops...). Nothing is uploaded: frames stay on
// the phone. The model (about 5 MB) downloads the first time it is used.

let modelPromise = null;

/** Loads the detector once and reuses it (code is split into its own chunk). */
export function loadDetector() {
  if (!modelPromise) {
    modelPromise = (async () => {
      const tf = await import('@tensorflow/tfjs');
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      try { await tf.ready(); } catch {}
      // Model weights download once from Google's public model storage
      return cocoSsd.load({ base: 'lite_mobilenet_v2' });
    })().catch((e) => { modelPromise = null; throw e; });
  }
  return modelPromise;
}

/** Detects objects in a playing <video>. Returns [{ label, score, box:[x,y,w,h] }]. */
export async function detectFrame(model, video, minScore = 0.5) {
  if (!model || !video || video.readyState < 2) return [];
  const preds = await model.detect(video, 12, minScore);
  return preds.map((p) => ({ label: p.class, score: p.score, box: p.bbox }));
}

/** "2 people, a cup and a laptop" */
export function describeObjects(objects) {
  const counts = {};
  objects.forEach((o) => { counts[o.label] = (counts[o.label] || 0) + 1; });
  const parts = Object.entries(counts).map(([label, n]) => {
    if (n === 1) return `${/^[aeiou]/i.test(label) ? 'an' : 'a'} ${label}`;
    const plural = label === 'person' ? 'people' : label.endsWith('s') ? label : `${label}s`;
    return `${n} ${plural}`;
  });
  if (!parts.length) return '';
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
